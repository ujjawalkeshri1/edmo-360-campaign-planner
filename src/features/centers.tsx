import { Suspense } from "react";
import { Link } from "@tanstack/react-router";
import {
  Palette,
  ShieldCheck,
  Rocket,
  Check,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { PageHeading, EmptyState, CreateButton, WorkspaceLoading } from "@/components/common";
import { useWorkspace } from "@/features/workspace";
import { AssetCard, CampaignAssets } from "@/features/assets";
import { LaunchDetails } from "@/features/launch";
import { validateAsset } from "@/features/rules";
import type { Campaign } from "@/types/campaign";
export function ComplianceReview({ campaign }: { campaign: Campaign }) {
  const assets = campaign.assets;
  const approved = assets.filter((a) => a.status === "APPROVED").length;
  const checks = assets.flatMap((a) => (a.compliance.length ? a.compliance : validateAsset(a)));
  const violations = checks.filter((c) => !c.passed);
  return (
    <>
      <div className="wizard-section-heading">
        <span className="section-icon">
          <ShieldCheck size={20} />
        </span>
        <div>
          <h2>Confidence in every detail</h2>
          <p>Check compliance, correct violations, and approve each creative version.</p>
        </div>
      </div>
      <div className="compliance-stats">
        <div>
          <CheckCircle2 size={19} />
          <strong>{checks.filter((c) => c.passed).length}</strong>
          <span>Passed checks</span>
        </div>
        <div>
          <AlertTriangle size={19} />
          <strong>{violations.length}</strong>
          <span>Blocking violations</span>
        </div>
        <div>
          <Clock size={19} />
          <strong>{assets.length - approved}</strong>
          <span>Pending assets</span>
        </div>
        <div>
          <ShieldCheck size={19} />
          <strong>{approved}</strong>
          <span>Approved assets</span>
        </div>
      </div>
      <div className="approval-progress">
        <span>Approval progress</span>
        <strong>
          {approved} / {assets.length} approved
        </strong>
        <div>
          <span style={{ width: `${assets.length ? (approved / assets.length) * 100 : 0}%` }} />
        </div>
      </div>
      <div className="compliance-rules">
        <span>
          <Check size={14} />
          Google headline ≤ 30 characters
        </span>
        <span>
          <Check size={14} />
          Google description ≤ 90 characters
        </span>
        <span>
          <Check size={14} />
          No admission or outcome guarantees
        </span>
        <span>
          <Check size={14} />
          Explicit unchecked email consent
        </span>
      </div>
      {assets.length ? (
        <div className="asset-grid">
          {assets.map((a) => (
            <AssetCard key={a.id} asset={a} campaign={campaign} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Palette size={24} />}
          title="No assets to review yet"
          description="Approve the plan and generate creative assets first."
        />
      )}
      {campaign.status === "READY_TO_LAUNCH" && (
        <div className="ready-message">
          <CheckCircle2 size={20} />
          <span>Every required asset is approved. Your campaign is ready for launch.</span>
        </div>
      )}
    </>
  );
}
export function CreativeStudio() {
  const { campaigns } = useWorkspace();
  const available = campaigns.filter((c) => c.assets.length || c.status === "PLAN_APPROVED");
  return (
    <>
      <PageHeading
        eyebrow="FROM STRATEGY TO STORY"
        title="Creative Studio"
        description="A home for every ad, landing page, and registration experience."
      >
        <CreateButton />
      </PageHeading>
      <div className="info-box">
        <Palette size={17} />
        Draft previews only. Creative assets are not published to advertising platforms.
      </div>
      {available.length ? (
        available.map((c) => (
          <section className="panel center-campaign" key={c.id}>
            <div className="center-campaign-heading">
              <div>
                <span className="eyebrow">{c.program}</span>
                <h2>{c.event_title}</h2>
              </div>
              <Link className="text-link" to="/campaigns/$id" params={{ id: c.id }}>
                View campaign
                <ArrowRight size={14} />
              </Link>
            </div>
            <CampaignAssets campaign={c} />
          </section>
        ))
      ) : (
        <EmptyState
          icon={<Palette size={28} />}
          title="Your next idea belongs here"
          description="Approve a campaign plan to start generating creative assets."
        >
          <CreateButton />
        </EmptyState>
      )}
    </>
  );
}
export function ApprovalCenter() {
  const { campaigns } = useWorkspace();
  const available = campaigns.filter((c) => c.assets.length > 0 && c.status !== "LAUNCHED");
  return (
    <>
      <PageHeading
        eyebrow="QUALITY AT EVERY STEP"
        title="Approval Center"
        description="Make sure every message is ready to represent your university."
      />
      <div className="info-box">
        <ShieldCheck size={17} />
        Approvals are version-specific. Editing or regenerating content removes its previous
        approval.
      </div>
      {available.length ? (
        available.map((c) => (
          <section className="panel center-campaign" key={c.id}>
            <div className="center-campaign-heading">
              <div>
                <span className="eyebrow">{c.program}</span>
                <h2>{c.event_title}</h2>
              </div>
              <Link className="text-link" to="/campaigns/$id" params={{ id: c.id }}>
                View campaign
                <ArrowRight size={14} />
              </Link>
            </div>
            <ComplianceReview campaign={c} />
          </section>
        ))
      ) : (
        <EmptyState
          icon={<ShieldCheck size={28} />}
          title="Nothing waiting on your approval"
          description="Generated campaign assets will appear here for compliance review."
        />
      )}
    </>
  );
}
export function LaunchCenter() {
  const { campaigns } = useWorkspace();
  const available = campaigns.filter((c) =>
    ["ASSETS_DRAFTED", "READY_TO_LAUNCH", "LAUNCHED"].includes(c.status),
  );
  return (
    <>
      <PageHeading
        eyebrow="THE FINAL MILE"
        title="Launch Center"
        description="Review readiness, confirm your launch, and keep every detail on record."
      />
      {available.length ? (
        available.map((c) => (
          <section className="panel center-campaign" key={c.id}>
            <Suspense fallback={<WorkspaceLoading />}>
              <LaunchDetails campaign={c} />
            </Suspense>
          </section>
        ))
      ) : (
        <EmptyState
          icon={<Rocket size={28} />}
          title="Great campaigns start with a plan"
          description="Generate and approve your assets to prepare for a simulated launch."
        >
          <CreateButton />
        </EmptyState>
      )}
    </>
  );
}
