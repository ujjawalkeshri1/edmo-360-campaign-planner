import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { CampaignWorkflow } from "@/features/campaign-workflow";
export const Route = createFileRoute("/campaigns/$id")({
  head: () => ({
    meta: [
      { title: "Campaign Details | EDMO 360" },
      {
        name: "description",
        content: "Review campaign strategy, assets, compliance, and launch readiness.",
      },
      { property: "og:title", content: "EDMO 360 Campaign Planner" },
      { property: "og:description", content: "Your complete university campaign workflow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Details,
});
function Details() {
  const { id } = getRouteApi("/campaigns/$id").useParams();
  return <CampaignWorkflow key={id} id={id} />;
}
