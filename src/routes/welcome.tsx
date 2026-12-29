import { createFileRoute, Link } from "@tanstack/react-router";
import { Rocket, Plus, Settings } from "lucide-react";
import { useWorkspace } from "@/features/workspace";

export const Route = createFileRoute("/welcome")({
  component: Welcome,
  head: () => ({ meta: [{ title: "Welcome | EDMO 360" }] }),
});

function Welcome() {
  const { user } = useWorkspace();
  const workspace = user?.workspace?.institution_name ?? "your workspace";
  return (
    <main className="page-container">
      <section className="welcome-onboarding">
        <span className="welcome-icon">
          <Rocket size={28} />
        </span>
        <span className="eyebrow">WORKSPACE READY</span>
        <h1>Welcome to {workspace}</h1>
        <p>
          Your isolated workspace is ready. Plan a campaign, generate approved creative assets, and
          simulate a launch.
        </p>
        <div className="welcome-actions">
          <Link className="button-primary" to="/campaigns/new">
            <Plus size={16} /> Create first campaign
          </Link>
          <Link className="button-secondary" to="/workspace-settings">
            <Settings size={16} /> Workspace settings
          </Link>
        </div>
      </section>
    </main>
  );
}
