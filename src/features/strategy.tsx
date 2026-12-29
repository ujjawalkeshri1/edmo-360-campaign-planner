import { useState } from "react";
import {
  Check,
  Target,
  AlertTriangle,
  ArrowRight,
  Save,
  Facebook,
  Linkedin,
  Search,
  RotateCcw,
  Mail,
  MessagesSquare,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/common";
import { projections, money } from "@/features/rules";
import { api, isMockMode } from "@/services/api";
import { useWorkspace } from "@/features/workspace";
import type { Campaign, Recommendation } from "@/types/campaign";
const channelIcons: Record<string, typeof Facebook> = {
  "Meta Ads": Facebook,
  "LinkedIn Ads": Linkedin,
  "Google Search": Search,
  Retargeting: RotateCcw,
  "Organic Social": MessagesSquare,
  "Email Marketing": Mail,
};
export function ChannelIcon({ channel }: { channel: string }) {
  const Icon = channelIcons[channel] ?? Target;
  return <Icon size={20} />;
}
export function Strategy({ campaign }: { campaign: Campaign }) {
  const { act, busy } = useWorkspace();
  const [items, setItems] = useState<Recommendation[]>(campaign.recommendations);
  const [confirm, setConfirm] = useState(false);
  const p = projections(items);
  const remaining = campaign.budget - p.budget;
  const coverage = Math.floor((p.registrations / campaign.registration_goal) * 100);
  const locked = campaign.status !== "RECOMMENDATIONS_READY";
  function update(index: number, patch: Partial<Recommendation>) {
    setItems(items.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }
  return (
    <>
      <div className="wizard-section-heading">
        <span className="section-icon">
          <Target size={20} />
        </span>
        <div>
          <h2>A plan built around your audience</h2>
          <p>Choose your channels and shape the allocation. Every projection is an estimate.</p>
        </div>
        {locked && (
          <span className="status-badge status-approved">
            <ShieldCheck size={14} />
            Plan approved
          </span>
        )}
      </div>
      <div className="strategy-summary">
        <div>
          <span>Available budget</span>
          <strong>{money(campaign.budget)}</strong>
        </div>
        <div>
          <span>Selected budget</span>
          <strong>{money(p.budget)}</strong>
        </div>
        <div className={remaining < 0 ? "text-destructive" : ""}>
          <span>Remaining budget</span>
          <strong>{money(remaining)}</strong>
        </div>
        <div>
          <span>Est. registrations</span>
          <strong>
            {p.registrations}
            <small> / {campaign.registration_goal}</small>
          </strong>
        </div>
      </div>
      {remaining < 0 && (
        <div className="warning-box error-box" role="alert">
          <AlertTriangle size={18} />
          Your allocation exceeds the available budget by {money(-remaining)}. Reduce allocations
          before approval.
        </div>
      )}
      <div className="channel-grid">
        {items.map((r, i) => (
          <article className={`channel-card ${r.selected ? "selected" : ""}`} key={r.channel}>
            <div className="channel-card-top">
              <span className={`channel-logo channel-${i}`}>
                <ChannelIcon channel={r.channel} />
              </span>
              <h3>{r.channel}</h3>
              <Checkbox
                aria-label={`Select ${r.channel}`}
                checked={r.selected}
                disabled={locked}
                onCheckedChange={(v) => update(i, { selected: v === true })}
              />
            </div>
            <p className="channel-audience">{r.target_audience}</p>
            <p className="channel-reason">{r.reason}</p>
            <div className="channel-assumption">
              <span>Cost per registration</span>
              <strong>{money(r.cost_per_registration)}</strong>
            </div>
            <label htmlFor={`budget-${i}`}>Allocated budget (USD)</label>
            <Input
              id={`budget-${i}`}
              type="number"
              min="0"
              disabled={locked || !r.selected}
              value={r.allocated_budget}
              onChange={(e) => update(i, { allocated_budget: Math.max(0, Number(e.target.value)) })}
            />
            <div className="channel-estimate">
              <span>Estimated registrations</span>
              <strong>
                {r.selected ? Math.floor(r.allocated_budget / r.cost_per_registration) : 0}
              </strong>
            </div>
          </article>
        ))}
      </div>
      <div className="projection-panel">
        <div>
          <h3>Registration goal coverage</h3>
          <span>
            {coverage}% <small>of {campaign.registration_goal} registration goal</small>
          </span>
        </div>
        <div className="projection-track">
          <span style={{ width: `${Math.min(100, coverage)}%` }} />
        </div>
        <div className="allocation-bars" aria-label="Budget allocation chart">
          {items
            .filter((r) => r.selected)
            .map((r, i) => (
              <span
                key={r.channel}
                className={`allocation-${i}`}
                style={{ flex: r.allocated_budget }}
                title={`${r.channel}: ${money(r.allocated_budget)}`}
              />
            ))}
        </div>
        <div className="allocation-legend">
          {items
            .filter((r) => r.selected)
            .map((r) => (
              <span key={r.channel}>
                {r.channel} · {money(r.allocated_budget)}
              </span>
            ))}
        </div>
        <p>
          Estimates use floor(channel budget ÷ cost per registration).{" "}
          {isMockMode
            ? "Demo assumptions are fictional."
            : "Cost assumptions are provided by your backend."}{" "}
          Actual outcomes may vary.
        </p>
      </div>
      {!locked && (
        <div className="form-actions">
          <span className="muted">Your approval is required before creating assets.</span>
          <div>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                void act(() => api.updateRecommendations(campaign.id, items), "Allocation saved.")
              }
            >
              <Save size={15} />
              Save allocation
            </Button>
            <Button
              disabled={busy || remaining < 0 || !items.some((r) => r.selected)}
              onClick={() => setConfirm(true)}
            >
              Approve campaign plan
              <ArrowRight size={15} />
            </Button>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Approve this campaign plan?"
        description={`You are approving ${items.filter((r) => r.selected).length} channels with ${money(p.budget)} allocated and ${p.registrations} estimated registrations. The approved strategy will be locked.`}
        busy={busy}
        confirmText="Approve plan"
        onConfirm={() =>
          void act(async () => {
            await api.updateRecommendations(campaign.id, items);
            const c = await api.approvePlan(campaign.id);
            setConfirm(false);
            return c;
          }, "Campaign plan approved. You can now generate creative assets.")
        }
      />
    </>
  );
}
