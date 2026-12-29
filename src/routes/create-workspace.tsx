import { createFileRoute } from "@tanstack/react-router";
import { RegisterView } from "@/features/auth";

export const Route = createFileRoute("/create-workspace")({
  head: () => ({
    meta: [
      { title: "Create Workspace | EDMO 360" },
      { name: "description", content: "Create an isolated EDMO 360 campaign workspace." },
    ],
  }),
  component: RegisterView,
});
