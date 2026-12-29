import { Link } from "@tanstack/react-router";
import {
  Megaphone,
  ShieldCheck,
  Wallet,
  Users,
  ArrowUpRight,
  ArrowRight,
  Sparkles,
  Plus,
  CalendarDays,
  Check,
  Rocket,
  FileText,
  ChevronRight,
  CircleHelp,
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { useWorkspace } from "@/features/workspace";
import { money, projections, dateLabel } from "@/features/rules";
import { PageHeading, CreateButton } from "@/components/common";
import { CampaignTable } from "@/features/campaign-table";
import { Button } from "@/components/ui/button";
import { isMockMode } from "@/services/api";
export function Dashboard() {
  const { campaigns, audit, user } = useWorkspace();
  const total = campaigns.length;
  const draft = campaigns.filter((c) => c.status === "DRAFT").length;
  const awaiting = campaigns.filter((c) => c.status === "ASSETS_DRAFTED").length;
  const launched = campaigns.filter((c) => c.status === "LAUNCHED").length;
  const planned = campaigns.reduce((a, c) => a + c.budget, 0);
  const registrations = campaigns.reduce(
    (a, c) => a + projections(c.recommendations).registrations,
    0,
  );
  const stats = [
    {
      label: "Total campaigns",
      value: String(total),
      icon: Megaphone,
      note: `${draft} campaigns in draft`,
      kind: "purple",
    },
    {
      label: "Awaiting approval",
      value: String(awaiting).padStart(2, "0"),
      icon: ShieldCheck,
      note: "Ready for your review",
      kind: "amber",
    },
    {
      label: "Total planned budget",
      value: money(planned),
      icon: Wallet,
      note: "Across all campaigns",
      kind: "blue",
    },
    {
      label: "Estimated registrations",
      value: registrations.toLocaleString(),
      icon: Users,
      note: "Projected, not guaranteed",
      kind: "green",
    },
  ];
  const breakdown = [
    { name: "Draft", value: draft, color: "var(--chart-draft)" },
    {
      name: "In progress",
      value: total - draft - awaiting - launched,
      color: "var(--chart-progress)",
    },
    { name: "Awaiting approval", value: awaiting, color: "var(--chart-approval)" },
    { name: "Launched", value: launched, color: "var(--chart-launched)" },
  ];
  return (
    <>
      <PageHeading
        title="Overview"
        description="A clear view of your campaigns. A confident next step."
      >
        <span className="date-chip">
          <CalendarDays size={15} />
          {dateLabel(new Date().toISOString())}
        </span>
        <CreateButton />
      </PageHeading>
      <section className="welcome-banner">
        <div>
          <span className="welcome-eyebrow">
            <span className="tiny-dot" /> YOUR MARKETING WORKSPACE
          </span>
          <h2>Good things start with a great plan.</h2>
          <p>
            Welcome back, {user?.name.split(" ")[0]}. Let’s turn your next event into meaningful
            connections.
          </p>
          <Link to="/campaigns/new">
            Create your next campaign <ArrowRight size={15} />
          </Link>
        </div>
        <div className="banner-art" aria-hidden="true">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-orbit orbit-three" />
          <div className="art-spark sparkle-one">✦</div>
          <div className="art-spark sparkle-two">✦</div>
          <div className="art-card art-card-back">
            <div className="art-line" />
            <div className="art-line short" />
          </div>
          <div className="art-card art-card-front">
            <span className="art-icon">
              <Megaphone size={25} />
            </span>
            <span className="art-line" />
            <span className="art-line short" />
            <span className="art-chart">
              <i />
              <i />
              <i />
              <i />
              <i />
            </span>
          </div>
          <div className="art-check">
            <Check size={20} />
          </div>
        </div>
      </section>
      <section className="stats-grid" aria-label="Campaign metrics">
        {stats.map((s) => (
          <article className="stat-card" key={s.label}>
            <div className="stat-top">
              <span>{s.label}</span>
              <span className={`stat-icon ${s.kind}`}>
                <s.icon size={17} />
              </span>
            </div>
            <strong>{s.value}</strong>
            <p>
              {s.kind === "amber" ? (
                <span className="tiny-dot" />
              ) : s.kind === "green" ? (
                <CircleHelp size={12} />
              ) : s.kind === "purple" ? (
                <FileText size={12} />
              ) : (
                <Wallet size={12} />
              )}{" "}
              {s.note}
            </p>
          </article>
        ))}
      </section>
      <div className="overview-middle">
        <section className="panel status-panel">
          <div className="panel-heading">
            <div>
              <h2>Campaign status</h2>
              <p>From the first idea to the final launch.</p>
            </div>
            <span className="subtle-chip">All campaigns</span>
          </div>
          <div className="status-chart-wrap">
            <div className="donut-chart">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={breakdown.filter((b) => b.value > 0)}
                    dataKey="value"
                    isAnimationActive={false}
                    innerRadius={66}
                    outerRadius={86}
                    paddingAngle={4}
                    cornerRadius={4}
                    stroke="none"
                  >
                    {breakdown
                      .filter((b) => b.value > 0)
                      .map((b) => (
                        <Cell key={b.name} fill={b.color} />
                      ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ borderRadius: 10, borderColor: "var(--border)", fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center">
                <strong>{total}</strong>
                <small>Total campaigns</small>
              </div>
            </div>
            <div className="chart-legend">
              {breakdown.map((b) => (
                <div key={b.name}>
                  <span className="legend-dot" style={{ background: b.color }} />
                  <span>{b.name}</span>
                  <strong>{b.value}</strong>
                </div>
              ))}
            </div>
          </div>
          <div className="panel-foot">
            <span>
              <Rocket size={14} />
              {launched} campaigns launched
            </span>
            <Link to="/campaigns">
              View campaigns <ArrowRight size={14} />
            </Link>
          </div>
        </section>
        <section className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <h2>Recent activity</h2>
              <p>The latest from your workspace.</p>
            </div>
            <Link to="/audit" className="icon-button" aria-label="View all activity">
              <ArrowUpRight size={18} />
            </Link>
          </div>
          <div className="activity-list">
            {audit.slice(0, 3).map((a) => (
              <div className="activity-item" key={a.id}>
                <span
                  className={`activity-icon ${a.action === "LAUNCHED" ? "green" : a.action.includes("APPROVED") ? "purple" : "blue"}`}
                >
                  {a.action === "LAUNCHED" ? (
                    <Rocket size={16} />
                  ) : a.action.includes("APPROVED") ? (
                    <ShieldCheck size={16} />
                  ) : (
                    <FileText size={16} />
                  )}
                </span>
                <div>
                  <p>
                    <strong>
                      {a.action === "LAUNCHED"
                        ? "Campaign launched"
                        : a.action.includes("APPROVED")
                          ? "Asset approved"
                          : "Campaign created"}
                    </strong>
                    <small>{dateLabel(a.timestamp)}</small>
                  </p>
                  <Link to="/campaigns/$id" params={{ id: a.campaign_id }}>
                    {a.campaign}
                  </Link>
                  <span>{a.user} · Marketing</span>
                </div>
              </div>
            ))}
            {audit.length === 0 && (
              <p className="muted">Your campaign activity will appear here.</p>
            )}
          </div>
          <div className="panel-foot">
            <Link to="/audit">
              View audit history <ArrowRight size={14} />
            </Link>
            <span>Every action, accounted for.</span>
          </div>
        </section>
      </div>
      <section className="panel recent-panel">
        <div className="panel-heading">
          <div>
            <h2>
              Recent campaigns <span className="count-badge">{total}</span>
            </h2>
            <p>Your latest plans, all in one place.</p>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to="/campaigns">
              View all campaigns <ArrowRight size={14} />
            </Link>
          </Button>
        </div>
        <CampaignTable
          campaigns={[...campaigns]
            .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
            .slice(0, 5)}
          compact
        />
      </section>
      <div className="dashboard-bottom">
        <div>
          <span className="bottom-spark">
            <Sparkles size={21} />
          </span>
          <div>
            <h3>Big ideas. A little AI assistance.</h3>
            <p>Start with a simple brief. Build a smarter campaign.</p>
          </div>
        </div>
        <Link to="/assistant">
          Explore Campaign Assistant <ChevronRight size={16} />
        </Link>
      </div>
      <p className="estimate-note">
        {isMockMode ? "You’re viewing fictional demonstration data. " : ""}All registration
        projections are estimates. Launches are simulated; no real ad spend occurs.
      </p>
    </>
  );
}
