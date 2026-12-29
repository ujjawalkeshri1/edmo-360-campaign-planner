import { Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "@/services/api";
import { useWorkspace, WorkspaceProvider } from "@/features/workspace";
import type { Workspace } from "@/types/campaign";

const { router, notifications } = vi.hoisted(() => ({
  router: {
    invalidate: vi.fn().mockResolvedValue(undefined),
    navigate: vi.fn().mockResolvedValue(undefined),
  },
  notifications: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@tanstack/react-router", () => ({ useRouter: () => router }));
vi.mock("sonner", () => ({ toast: notifications }));

const workspace = {
  user: { id: "owner", name: "Owner", email: "owner@example.edu", role: "MARKETING" },
  campaigns: [],
  audit: [],
} satisfies Workspace;

function SessionProbe() {
  const { user, signOut } = useWorkspace();
  return (
    <>
      <span>{user?.name ?? "Signed out"}</span>
      <button onClick={() => void signOut()}>Log out</button>
    </>
  );
}

function renderWorkspace() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["workspace"], workspace);
  client.setQueryData(["readiness", "private-campaign"], { ready: true });
  render(
    <QueryClientProvider client={client}>
      <Suspense fallback={<span>Loading</span>}>
        <WorkspaceProvider>
          <SessionProbe />
        </WorkspaceProvider>
      </Suspense>
    </QueryClientProvider>,
  );
  return client;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("logout session verification", () => {
  it("clears cached private data and replaces the route after the session ends", async () => {
    vi.spyOn(api, "logout").mockResolvedValue(null);
    vi.spyOn(api, "me").mockRejectedValue(new ApiError(401, "Authentication required"));
    const client = renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    await screen.findByText("Signed out");
    await waitFor(() =>
      expect(router.navigate).toHaveBeenCalledWith({ to: "/login", replace: true }),
    );
    expect(client.getQueryData(["readiness", "private-campaign"])).toBeUndefined();
    expect(notifications.success).toHaveBeenCalledWith("You have signed out.");
  });

  it("does not claim success when the server still recognizes the session", async () => {
    vi.spyOn(api, "logout").mockResolvedValue(null);
    vi.spyOn(api, "me").mockResolvedValue(workspace.user);
    renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    await waitFor(() => expect(notifications.error).toHaveBeenCalled());
    expect(screen.getByText("Owner")).toBeInTheDocument();
    expect(router.navigate).not.toHaveBeenCalled();
    expect(notifications.success).not.toHaveBeenCalled();
  });

  it("reports a failed logout without discarding the active session", async () => {
    vi.spyOn(api, "logout").mockRejectedValue(new ApiError(0, "Network unavailable"));
    const me = vi.spyOn(api, "me");
    renderWorkspace();
    fireEvent.click(screen.getByRole("button", { name: "Log out" }));
    await waitFor(() => expect(notifications.error).toHaveBeenCalledWith("Network unavailable"));
    expect(me).not.toHaveBeenCalled();
    expect(screen.getByText("Owner")).toBeInTheDocument();
    expect(notifications.success).not.toHaveBeenCalled();
  });
});
