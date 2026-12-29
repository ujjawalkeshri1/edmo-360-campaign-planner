import { createFileRoute } from "@tanstack/react-router";
import { LoginView } from "@/features/auth";
export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign In | EDMO 360" },
      { name: "description", content: "Sign in to Connected University marketing workspace." },
      { property: "og:title", content: "EDMO 360 — Sign In" },
      {
        property: "og:description",
        content: "Sign in to Connected University marketing workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoginView,
});
