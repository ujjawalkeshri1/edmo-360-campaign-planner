import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, MoreHorizontal, Megaphone } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StatusBadge, EmptyState, CreateButton } from "@/components/common";
import { money, projections, dateLabel } from "@/features/rules";
import type { Campaign } from "@/types/campaign";
export function CampaignTable({
  campaigns,
  compact = false,
}: {
  campaigns: Campaign[];
  compact?: boolean;
}) {
  if (!campaigns.length)
    return (
      <EmptyState
        icon={<Megaphone size={24} />}
        title="No campaigns found"
        description="Start a new campaign or try a different search."
      >
        <CreateButton />
      </EmptyState>
    );
  return (
    <div className="table-scroll">
      <table className="campaign-table">
        <thead>
          <tr>
            <th>Campaign name</th>
            <th>Event / Program</th>
            <th>Status</th>
            <th>Budget</th>
            <th>Est. registrations</th>
            {!compact && <th>Last updated</th>}
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {campaigns.map((c, i) => (
            <tr key={c.id}>
              <td>
                <div className="campaign-name-cell">
                  <span className={`campaign-icon campaign-icon-${i % 4}`}>
                    <CalendarDays size={17} />
                  </span>
                  <Link to="/campaigns/$id" params={{ id: c.id }}>
                    <strong>{c.event_title}</strong>
                    <small>{dateLabel(c.event_date)}</small>
                  </Link>
                </div>
              </td>
              <td>
                <span className="table-primary">{c.event_type}</span>
                <small>{c.program}</small>
              </td>
              <td>
                <StatusBadge status={c.status} />
              </td>
              <td className="table-number">{money(c.budget)}</td>
              <td>
                <span className="table-number">
                  {c.status === "DRAFT" ? "—" : projections(c.recommendations).registrations}
                </span>
                {c.status !== "DRAFT" && <small>of {c.registration_goal} goal</small>}
              </td>
              {!compact && <td className="date-cell">{dateLabel(c.updated_at)}</td>}
              <td>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="icon-button" aria-label={`Actions for ${c.event_title}`}>
                      <MoreHorizontal size={18} />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                      <Link to="/campaigns/$id" params={{ id: c.id }}>
                        View campaign <ArrowRight size={14} />
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/audit" search={{ campaign: c.id }}>
                        View audit history
                      </Link>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
