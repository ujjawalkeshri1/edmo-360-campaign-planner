import { useState, Suspense } from "react";
import { Link } from "@tanstack/react-router";
import {
  CalendarDays,
  Target,
  Palette,
  ShieldCheck,
  Rocket,
  Check,
  ArrowLeft,
  ArrowRight,
  LockKeyhole,
  FileText,
} from "lucide-react";
import { PageHeading, StatusBadge, EmptyState, WorkspaceLoading } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/features/workspace";
import { accessibleStep, money } from "@/features/rules";
import { BriefForm } from "@/features/brief-form";
import { Strategy } from "@/features/strategy";
import { CampaignAssets } from "@/features/assets";
import { ComplianceReview } from "@/features/centers";
import { LaunchDetails } from "@/features/launch";
const steps = [
  { name: "Event brief", icon: CalendarDays },
  { name: "Campaign strategy", icon: Target },
  { name: "Creative assets", icon: Palette },
  { name: "Review & approval", icon: ShieldCheck },
  { name: "Launch", icon: Rocket },
];
export function Stepper({
  step,
  maxStep,
  onChange,
}: {
  step: number;
  maxStep: number;
  onChange: (n: number) => void;
}) {
  return (
    <nav className="wizard-stepper" aria-label="Campaign progress">
      {steps.map((s, i) => (
        <button
          key={s.name}
          disabled={i + 1 > maxStep}
          onClick={() => onChange(i + 1)}
          className={`${step === i + 1 ? "current" : ""} ${i + 1 < maxStep ? "complete" : ""}`}
          aria-current={step === i + 1 ? "step" : undefined}
        >
          <span>
            {i + 1 < maxStep ? (
              <Check size={16} />
            ) : i + 1 > maxStep ? (
              <LockKeyhole size={13} />
            ) : (
              i + 1
            )}
          </span>
          <div>
            <small>STEP {i + 1}</small>
            <strong>{s.name}</strong>
          </div>
        </button>
      ))}
    </nav>
  );
}
export function NewCampaign() {
  return (
    <>
      <Link to="/campaigns" className="back-link">
        <ArrowLeft size={14} />
        All campaigns
      </Link>
      <PageHeading
        title="Create a campaign"
        description="From a great idea to a meaningful connection. Let’s get started."
      />
      <Stepper step={1} maxStep={1} onChange={() => {}} />
      <div className="panel wizard-panel">
        <BriefForm />
      </div>
      <p className="estimate-note">
        Your campaign is saved to the campaign service. In demo mode, drafts are stored only in this
        browser.
      </p>
    </>
  );
}
export function CampaignWorkflow({ id }: { id: string }) {
  const { campaigns } = useWorkspace();
  const c = campaigns.find((c) => c.id === id);
  const [requested, setRequested] = useState<number | null>(null);
  if (!c)
    return (
      <EmptyState
        icon={<FileText size={28} />}
        title="Campaign not found"
        description="This campaign may no longer exist in your workspace."
      >
        <Button asChild>
          <Link to="/campaigns">Back to campaigns</Link>
        </Button>
      </EmptyState>
    );
  const max = accessibleStep(c);
  const step = requested === null ? max : Math.min(requested, max);
  return (
    <>
      <Link to="/campaigns" className="back-link">
        <ArrowLeft size={14} />
        All campaigns
      </Link>
      <PageHeading
        title={c.event_title}
        description={`${c.event_type} · ${c.program} · ${money(c.budget)} planned budget`}
      >
        <StatusBadge status={c.status} />
        <Button variant="outline" asChild>
          <Link to="/audit" search={{ campaign: c.id }}>
            Audit history
            <ArrowRight size={14} />
          </Link>
        </Button>
      </PageHeading>
      <Stepper step={step} maxStep={max} onChange={setRequested} />
      <section className="panel wizard-panel">
        {step === 1 ? (
          c.status === "DRAFT" ? (
            <BriefForm campaign={c} />
          ) : (
            <div className="brief-summary">
              <h2>Event brief</h2>
              <p className="muted">The brief is read-only after the strategy has been generated.</p>
              <dl>
                {Object.entries({
                  Event: c.event_title,
                  Program: c.program,
                  Date: c.event_date,
                  Time: `${c.event_time} · ${c.time_zone}`,
                  Audience: c.target_audience,
                  "Registration goal": c.registration_goal,
                  Budget: money(c.budget),
                }).map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )
        ) : step === 2 ? (
          <Strategy key={c.id} campaign={c} />
        ) : step === 3 ? (
          <CampaignAssets campaign={c} />
        ) : step === 4 ? (
          <ComplianceReview campaign={c} />
        ) : (
          <Suspense fallback={<WorkspaceLoading />}>
            <LaunchDetails campaign={c} />
          </Suspense>
        )}
        {step < max && (
          <div className="wizard-next">
            <Button onClick={() => setRequested(step + 1)}>
              Continue to {steps[step]?.name}
              <ArrowRight size={15} />
            </Button>
          </div>
        )}
      </section>
    </>
  );
}
