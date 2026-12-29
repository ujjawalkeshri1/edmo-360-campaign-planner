import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { Search, SlidersHorizontal, Megaphone } from "lucide-react";
import { useWorkspace } from "@/features/workspace";
import { PageHeading, CreateButton, SelectControl } from "@/components/common";
import { Input } from "@/components/ui/input";
import { CampaignTable } from "@/features/campaign-table";
import { statusLabels } from "@/features/rules";
export const Route = createFileRoute("/campaigns/")({
  validateSearch: z.object({ q: z.string().optional(), status: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Campaigns | EDMO 360" },
      { name: "description", content: "Search and manage university marketing campaigns." },
      { property: "og:title", content: "EDMO 360 Campaigns" },
      { property: "og:description", content: "Every university campaign in one workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Campaigns,
});
function Campaigns() {
  const { campaigns } = useWorkspace();
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const rows = campaigns.filter(
    (c) =>
      (!filters.q ||
        `${c.event_title} ${c.program} ${c.event_type}`
          .toLowerCase()
          .includes(filters.q.toLowerCase())) &&
      (!filters.status || statusLabels[c.status] === filters.status),
  );
  return (
    <>
      <PageHeading
        title="Campaigns"
        description="Your next big idea, and every step that brings it to life."
      >
        <CreateButton />
      </PageHeading>
      <div className="campaign-list-summary">
        <span>
          <Megaphone size={18} />
          <strong>{campaigns.length}</strong> campaigns in your workspace
        </span>
        <p>Plan thoughtfully. Connect meaningfully.</p>
      </div>
      <section className="panel">
        <div className="table-toolbar">
          <div className="search-field">
            <Search size={16} />
            <Input
              aria-label="Search campaigns"
              placeholder="Search campaigns, programs…"
              value={filters.q ?? ""}
              onChange={(e) => void navigate({ search: { ...filters, q: e.target.value } })}
            />
          </div>
          <div className="table-filter">
            <SlidersHorizontal size={15} />
            <SelectControl
              label="Filter campaigns by status"
              value={filters.status ?? "All statuses"}
              options={["All statuses", ...Object.values(statusLabels)]}
              onChange={(v) =>
                void navigate({ search: { ...filters, status: v === "All statuses" ? "" : v } })
              }
            />
          </div>
        </div>
        <CampaignTable
          campaigns={[...rows].sort((a, b) => b.updated_at.localeCompare(a.updated_at))}
        />
        <div className="table-bottom">
          Showing {rows.length} of {campaigns.length} campaigns{" "}
          <span>All budgets in USD · Registration estimates are not guaranteed</span>
        </div>
      </section>
    </>
  );
}
