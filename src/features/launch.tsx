import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Rocket,
  Check,
  AlertTriangle,
  ShieldCheck,
  ExternalLink,
  ArrowRight,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, StatusBadge } from "@/components/common";
import { useWorkspace } from "@/features/workspace";
import { api } from "@/services/api";
import { money, projections, dateLabel } from "@/features/rules";
import { assetTitle } from "@/features/assets";
import type { Campaign } from "@/types/campaign";
export function LaunchDetails({ campaign }: { campaign: Campaign }) {
  const { act, busy } = useWorkspace();
  const [confirm, setConfirm] = useState(false);
  const { data: readiness } = useSuspenseQuery({
    queryKey: ["readiness", campaign.id, campaign.updated_at],
    queryFn: () => api.readiness(campaign.id),
    retry: false,
  });
  const p = projections(campaign.recommendations);
  const launched = campaign.status === "LAUNCHED";
  return (
    <div className="launch-detail">
      <div className="wizard-section-heading">
        <span className="section-icon">
          <Rocket size={20} />
        </span>
        <div>
          <h2>{launched ? "Your campaign is on its way." : "One final check. Then, liftoff."}</h2>
          <p>
            {launched
              ? "Simulated launch confirmed. No advertisements were published and no real spend occurred."
              : "Review the campaign and make sure every required asset is approved."}
          </p>
        </div>
        <StatusBadge status={campaign.status} />
      </div>
      {launched && (
        <div className="launch-success">
          <span>
            <Check size={28} />
          </span>
          <div>
            <h3>Simulated launch confirmed</h3>
            <p>
              {campaign.launched_at ? new Date(campaign.launched_at).toLocaleString("en-US") : ""}
            </p>
          </div>
          <Link to="/audit" search={{ campaign: campaign.id }}>
            View audit record
            <ArrowRight size={15} />
          </Link>
        </div>
      )}
      <div className="launch-grid">
        <div className="panel launch-summary">
          <h3>Campaign summary</h3>
          <h2>{campaign.event_title}</h2>
          <dl>
            <div>
              <dt>Event</dt>
              <dd>
                {campaign.event_type} · {campaign.program}
              </dd>
            </div>
            <div>
              <dt>Date & time</dt>
              <dd>
                {dateLabel(campaign.event_date)} · {campaign.event_time}
                <small>{campaign.time_zone}</small>
              </dd>
            </div>
            <div>
              <dt>Target audience</dt>
              <dd>{campaign.target_audience}</dd>
            </div>
            <div>
              <dt>Allocated budget</dt>
              <dd>{money(p.budget)}</dd>
            </div>
            <div>
              <dt>Estimated registrations</dt>
              <dd>
                {p.registrations} <small>Not guaranteed</small>
              </dd>
            </div>
            <div>
              <dt>Selected channels</dt>
              <dd className="channel-tags">
                {campaign.recommendations
                  .filter((r) => r.selected)
                  .map((r) => (
                    <span key={r.channel}>{r.channel}</span>
                  ))}
              </dd>
            </div>
          </dl>
        </div>
        <div className="panel readiness-panel">
          <h3>
            <ShieldCheck size={18} />
            Launch readiness
          </h3>
          <p>Checks returned by your campaign service.</p>
          <div className="readiness-list">
            {readiness.checks.map((c) => (
              <div key={c.label} className={c.passed ? "check-pass" : "check-fail"}>
                {c.passed ? <Check size={16} /> : <Clock size={16} />}
                <span>{c.label}</span>
              </div>
            ))}
          </div>
          <div className="info-box">
            <AlertTriangle size={16} />
            <span>
              Launch is simulated. No real advertising spend occurs and no ads are published.
            </span>
          </div>
          {!launched && (
            <Button disabled={busy || !readiness.ready} onClick={() => setConfirm(true)}>
              <Rocket size={16} />
              Launch campaign
            </Button>
          )}
          {!launched && !readiness.ready && (
            <small className="muted">Approve all required assets to enable launch.</small>
          )}
        </div>
      </div>
      <div className="panel launch-asset-references">
        <h3>{launched ? "Launched asset references" : "Campaign assets"}</h3>
        {campaign.assets.map((a) => (
          <div key={a.id}>
            <span>
              {assetTitle(a)}{" "}
              <small>
                v{a.version} · {a.id}
              </small>
            </span>
            <StatusBadge status={a.status} />
          </div>
        ))}
        {campaign.assets.length === 0 && <p className="muted">No assets generated yet.</p>}
      </div>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Confirm simulated launch?"
        description={`Launch ${campaign.event_title} across ${campaign.recommendations.filter((r) => r.selected).length} channels with ${money(p.budget)} planned budget? This is a simulation—no real ads or spend.`}
        busy={busy}
        confirmText="Confirm simulated launch"
        onConfirm={() =>
          void act(async () => {
            const c = await api.launch(campaign.id, campaign.revision ?? 1, crypto.randomUUID());
            setConfirm(false);
            return c;
          }, "Simulated launch confirmed by the campaign service.")
        }
      />
    </div>
  );
}
