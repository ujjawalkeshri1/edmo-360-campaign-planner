import { createFileRoute } from "@tanstack/react-router";
import { CreativeStudio } from "@/features/centers";
export const Route = createFileRoute("/creative-studio")({
  head: () => ({
    meta: [
      { title: "Creative Studio | EDMO 360" },
      {
        name: "description",
        content: "Edit campaign ads, event landing pages, and registration forms.",
      },
      { property: "og:title", content: "EDMO 360 — Creative Studio" },
      {
        property: "og:description",
        content: "Edit campaign ads, event landing pages, and registration forms.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CreativeStudio,
});
