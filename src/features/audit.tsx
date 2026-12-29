import { History, Search, ShieldCheck, Rocket, FileText, Pencil, RotateCcw } from "lucide-react";
import { useWorkspace } from "@/features/workspace";
import { PageHeading, SelectControl, EmptyState } from "@/components/common";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { dateLabel } from "@/features/rules";
import { Link } from "@tanstack/react-router";
export interface AuditFilters {
  campaign?: string | undefined;
  action?: string | undefined;
  date?: string | undefined;
  q?: string | undefined;
}
export function AuditHistory({
  filters,
  onFilter,
}: {
  filters: AuditFilters;
  onFilter: (filters: AuditFilters) => void;
}) {
  const { audit, campaigns } = useWorkspace();
  const rows = audit.filter(
    (a) =>
      (!filters.campaign || a.campaign_id === filters.campaign) &&
      (!filters.action || a.action === filters.action) &&
      (!filters.date || a.timestamp.startsWith(filters.date)) &&
      (!filters.q ||
        `${a.details} ${a.user} ${a.campaign}`.toLowerCase().includes(filters.q.toLowerCase())),
  );
  const actions = [...new Set(audit.map((a) => a.action))];
  return (
    <>
      <PageHeading
        eyebrow="A CLEAR RECORD"
        title="Audit History"
        description="Every decision, version, and launch. Transparent by design."
      />
      <section className="panel">
        <div className="table-toolbar audit-toolbar">
          <div className="search-field">
            <Search size={16} />
            <Input
              aria-label="Search audit history"
              placeholder="Search history…"
              value={filters.q ?? ""}
              onChange={(e) => onFilter({ ...filters, q: e.target.value })}
            />
          </div>
          <SelectControl
            label="Filter by campaign"
            value={filters.campaign ?? "all"}
            onChange={(v) => onFilter({ ...filters, campaign: v === "all" ? "" : v })}
            options={["all", ...campaigns.map((c) => c.id)]}
            labels={{
              all: "All campaigns",
              ...Object.fromEntries(campaigns.map((c) => [c.id, c.event_title])),
            }}
          />
          <SelectControl
            label="Filter by action"
            value={filters.action ?? "All actions"}
            onChange={(v) => onFilter({ ...filters, action: v === "All actions" ? "" : v })}
            options={["All actions", ...actions]}
          />
          <Input
            type="date"
            aria-label="Filter by date"
            value={filters.date ?? ""}
            onChange={(e) => onFilter({ ...filters, date: e.target.value })}
          />
          <Button variant="ghost" size="sm" onClick={() => onFilter({})}>
            Reset
          </Button>
        </div>
        {filters.campaign && (
          <p className="audit-selected">
            Campaign:{" "}
            {campaigns.find((c) => c.id === filters.campaign)?.event_title ?? filters.campaign}
          </p>
        )}
        {rows.length ? (
          <div className="table-scroll">
            <table className="audit-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>User / Role</th>
                  <th>Action</th>
                  <th>Campaign / Asset</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td>
                      {dateLabel(a.timestamp)}
                      <small>
                        {new Date(a.timestamp).toLocaleTimeString("en-US", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </small>
                    </td>
                    <td>
                      <strong>{a.user}</strong>
                      <small>{a.role === "MARKETING" ? "Marketing" : "Admissions"}</small>
                    </td>
                    <td>
                      <span className="audit-action">
                        {a.action.includes("APPROVED") ? (
                          <ShieldCheck size={14} />
                        ) : a.action === "LAUNCHED" ? (
                          <Rocket size={14} />
                        ) : a.action === "EDITED" ? (
                          <Pencil size={14} />
                        ) : a.action === "REGENERATED" ? (
                          <RotateCcw size={14} />
                        ) : (
                          <FileText size={14} />
                        )}{" "}
                        {a.action.replaceAll("_", " ").toLowerCase()}
                      </span>
                    </td>
                    <td>
                      <Link to="/campaigns/$id" params={{ id: a.campaign_id }}>
                        {a.campaign}
                      </Link>
                      {a.asset && <small>{a.asset}</small>}
                    </td>
                    <td className="audit-details">{a.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={<History size={26} />}
            title="No matching activity"
            description="Try a different filter. New campaign actions appear here automatically."
          />
        )}
        <div className="table-bottom">
          {rows.length} event{rows.length === 1 ? "" : "s"} · Returned by the campaign service
        </div>
      </section>
    </>
  );
}
