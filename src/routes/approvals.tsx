import { createFileRoute } from "@tanstack/react-router";
import { ApprovalCenter } from "@/features/centers";
export const Route = createFileRoute("/approvals")({
  head: () => ({
    meta: [
      { title: "Approval Center | EDMO 360" },
      {
        name: "description",
        content: "Check creative compliance and explicitly approve campaign assets.",
      },
      { property: "og:title", content: "EDMO 360 — Approval Center" },
      {
        property: "og:description",
        content: "Check creative compliance and explicitly approve campaign assets.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ApprovalCenter,
});
