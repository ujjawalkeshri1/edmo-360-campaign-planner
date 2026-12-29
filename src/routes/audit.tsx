import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { AuditHistory } from "@/features/audit";
export const Route = createFileRoute("/audit")({
  validateSearch: z.object({
    campaign: z.string().optional(),
    action: z.string().optional(),
    date: z.string().optional(),
    q: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "Audit History | EDMO 360" },
      {
        name: "description",
        content: "Review campaign edits, generations, approvals, and launch records.",
      },
      { property: "og:title", content: "EDMO 360 Audit History" },
      { property: "og:description", content: "Every campaign decision, transparently recorded." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Audit,
});
function Audit() {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return <AuditHistory filters={filters} onFilter={(s) => void navigate({ search: s })} />;
}
