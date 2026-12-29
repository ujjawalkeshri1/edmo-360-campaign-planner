import { createFileRoute } from "@tanstack/react-router";
import { CampaignAssistant } from "@/features/assistant";
export const Route = createFileRoute("/assistant")({
  head: () => ({
    meta: [
      { title: "AI Campaign Assistant | EDMO 360" },
      {
        name: "description",
        content: "Prepare a campaign brief using your connected FastAPI assistant.",
      },
      { property: "og:title", content: "EDMO 360 — AI Campaign Assistant" },
      {
        property: "og:description",
        content: "Prepare a campaign brief using your connected FastAPI assistant.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CampaignAssistant,
});
