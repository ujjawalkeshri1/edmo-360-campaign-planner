import { createFileRoute } from "@tanstack/react-router";
import { WorkspaceSettings } from "@/features/workspace-settings";

export const Route = createFileRoute("/workspace-settings")({
  head: () => ({
    meta: [
      { title: "Workspace Settings | EDMO 360" },
      { name: "description", content: "Manage EDMO 360 workspace details." },
    ],
  }),
  component: WorkspaceSettings,
});
