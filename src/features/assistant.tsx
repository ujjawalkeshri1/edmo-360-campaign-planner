import { useState } from "react";
import { Sparkles, ArrowUp, ShieldCheck, Plus, MessageSquare, ArrowRight } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useWorkspace } from "@/features/workspace";
import { api, isMockMode } from "@/services/api";
import { briefSchema } from "@/features/rules";
import { PageHeading, ConfirmDialog } from "@/components/common";
import type { Brief } from "@/types/campaign";
export function CampaignAssistant() {
  const { act, busy } = useWorkspace();
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [parsed, setParsed] = useState<{ brief: Partial<Brief>; missing_fields: string[] } | null>(
    null,
  );
  const [history, setHistory] = useState<string[]>([]);
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <PageHeading
        eyebrow="A THOUGHTFUL START"
        title="AI Campaign Assistant"
        description="Start with your idea. Keep every decision in your hands."
      />
      <section className="panel assistant-page">
        <div className="assistant-welcome">
          <span>
            <Sparkles size={30} />
          </span>
          <h2>What’s your next big idea?</h2>
          <p>
            Describe your event, audience, budget, and goals. Your connected campaign service will
            prepare a brief.
          </p>
          <button
            onClick={() =>
              setMessage(
                "Plan a webinar for the Online MBA on January 14, 2027 at 5 PM America/New_York for working professionals, with a $4,000 budget and a goal of 200 registrations.",
              )
            }
          >
            <MessageSquare size={16} />
            <span>Plan an Online MBA webinar with a $4,000 budget.</span>
            <ArrowRight size={15} />
          </button>
        </div>
        {isMockMode && (
          <div className="info-box">
            <ShieldCheck size={18} />
            <span>
              Connect your FastAPI assistant endpoint to enable brief parsing. Demo mode does not
              produce fake AI responses.
            </span>
          </div>
        )}
        <div className="chat-history">
          {history.map((h, i) => (
            <div className="chat-message" key={i}>
              {h}
            </div>
          ))}
          {parsed && (
            <div className="parsed-brief">
              <h3>Suggested campaign brief</h3>
              <dl>
                {Object.entries(parsed.brief).map(([k, v]) => (
                  <div key={k}>
                    <dt>{k.replaceAll("_", " ")}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              {parsed.missing_fields.length > 0 ? (
                <p className="warning-box">
                  Please provide: {parsed.missing_fields.join(", ")}. Add the details in your next
                  message.
                </p>
              ) : (
                <Button
                  disabled={busy || !briefSchema.safeParse(parsed.brief).success}
                  onClick={() => setConfirm(true)}
                >
                  <Plus size={15} />
                  Confirm and create draft
                </Button>
              )}
            </div>
          )}
        </div>
        <form
          className="assistant-input"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!message.trim()) return;
            const text = message;
            setHistory([...history, text]);
            const result = await act(() => api.parseBrief([...history, text].join("\n")));
            if (result) {
              setParsed(result);
              setMessage("");
            }
          }}
        >
          <Textarea
            aria-label="Campaign brief message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell me about the campaign you have in mind…"
            rows={3}
          />
          <Button
            type="submit"
            size="icon"
            aria-label="Send campaign brief"
            disabled={busy || !message.trim()}
          >
            <ArrowUp size={18} />
          </Button>
        </form>
        <p className="assistant-disclaimer">
          <ShieldCheck size={13} />
          Your assistant never approves plans, approves assets, or launches campaigns.
        </p>
      </section>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Create this campaign draft?"
        description="This saves an event brief only. No plans or assets will be approved, and no campaign will be launched."
        busy={busy}
        confirmText="Create draft"
        onConfirm={() => {
          const b = briefSchema.safeParse(parsed?.brief);
          if (b.success)
            void act(async () => {
              const c = await api.create(b.data);
              setConfirm(false);
              void navigate({ to: "/campaigns/$id", params: { id: c.id } });
              return c;
            }, "Campaign draft created.");
        }}
      />
    </>
  );
}
