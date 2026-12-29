import { createFileRoute } from "@tanstack/react-router";
import { AccessDeniedView } from "@/features/auth";
export const Route = createFileRoute("/access-denied")({
  head: () => ({
    meta: [
      { title: "Access Restricted | EDMO 360" },
      { name: "description", content: "Campaign planning requires the Marketing role." },
      { property: "og:title", content: "EDMO 360 — Access Restricted" },
      { property: "og:description", content: "Campaign planning requires the Marketing role." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AccessDeniedView,
});
