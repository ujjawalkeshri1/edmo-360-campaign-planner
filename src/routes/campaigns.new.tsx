import { createFileRoute } from "@tanstack/react-router";
import { NewCampaign } from "@/features/campaign-workflow";
export const Route = createFileRoute("/campaigns/new")({
  head: () => ({
    meta: [
      { title: "Create Campaign | EDMO 360" },
      { name: "description", content: "Create an event brief and university campaign strategy." },
      { property: "og:title", content: "Create a campaign with EDMO 360" },
      {
        property: "og:description",
        content: "From your event idea to a thoughtful marketing plan.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewCampaign,
});
