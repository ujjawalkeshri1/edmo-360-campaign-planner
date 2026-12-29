import { createFileRoute } from "@tanstack/react-router";
import { LaunchCenter } from "@/features/centers";
export const Route = createFileRoute("/launch")({
  head: () => ({
    meta: [
      { title: "Launch Center | EDMO 360" },
      { name: "description", content: "Review readiness and confirm simulated campaign launches." },
      { property: "og:title", content: "EDMO 360 — Launch Center" },
      {
        property: "og:description",
        content: "Review readiness and confirm simulated campaign launches.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LaunchCenter,
});
