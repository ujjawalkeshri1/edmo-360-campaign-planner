import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/features/dashboard";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Overview | EDMO 360" },
      { name: "description", content: "Plan and manage Connected University marketing campaigns." },
      { property: "og:title", content: "EDMO 360 — Campaign Overview" },
      { property: "og:description", content: "Thoughtful campaigns. Meaningful connections." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});
