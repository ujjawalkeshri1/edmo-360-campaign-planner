import { afterEach, describe, expect, it, vi } from "vitest";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});
async function liveApi() {
  vi.stubEnv("VITE_USE_MOCK_API", "false");
  vi.resetModules();
  return import("@/services/api");
}
describe("Real API errors and boundary", () => {
  it("opens explicitly configured compiled demos without calling FastAPI", async () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_USE_MOCK_API", "true");
    vi.resetModules();
    localStorage.clear();
    const fetcher = vi.fn().mockRejectedValue(new Error("No FastAPI available"));
    vi.stubGlobal("fetch", fetcher);
    const { getWorkspace, isMockMode } = await import("@/services/api");
    expect(isMockMode).toBe(true);
    const workspace = await getWorkspace();
    expect(workspace.user?.role).toBe("MARKETING");
    expect(workspace.campaigns.length).toBeGreaterThan(0);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("keeps unconfigured production in real API mode", async () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_USE_MOCK_API", undefined);
    vi.resetModules();
    const { isMockMode } = await import("@/services/api");
    expect(isMockMode).toBe(false);
  });
  it("uses credentials include and the configured API base", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify([]), { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const { api, apiBaseUrl } = await liveApi();
    await api.campaigns();
    expect(fetcher).toHaveBeenCalledWith(
      `${apiBaseUrl}/campaigns`,
      expect.objectContaining({ credentials: "include" }),
    );
  });
  it("reports 401 as an expired session", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 401 })));
    const { api } = await liveApi();
    await expect(api.campaigns()).rejects.toMatchObject({
      status: 401,
      message: "Your session has expired. Please sign in.",
    });
  });
  it("reports 403 as Marketing-only access", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 403 })));
    const { api } = await liveApi();
    await expect(api.campaigns()).rejects.toMatchObject({
      status: 403,
      message: "Campaign planning requires the Marketing role.",
    });
  });
  it("shows backend validation details", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: "Headline exceeds 30 characters" }), {
          status: 422,
        }),
      ),
    );
    const { api } = await liveApi();
    await expect(api.approveAsset("a")).rejects.toMatchObject({
      status: 422,
      message: "Headline exceeds 30 characters",
    });
  });
  it("posts workspace registration through the real API", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ id: "u1", name: "Owner", email: "owner@example.edu", role: "MARKETING" }),
        {
          status: 201,
        },
      ),
    );
    vi.stubGlobal("fetch", fetcher);
    const { api } = await liveApi();
    await api.register({
      institution_name: "Example University",
      workspace_name: "Example Marketing",
      full_name: "Owner Example",
      email: "owner@example.edu",
      password: "StrongPass123",
      confirm_password: "StrongPass123",
    });
    expect(fetcher).toHaveBeenCalledWith(
      expect.stringContaining("/auth/register"),
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
  });
  it("never falls back to demo data after a network error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const { api, isMockMode } = await liveApi();
    expect(isMockMode).toBe(false);
    await expect(api.campaigns()).rejects.toMatchObject({ status: 0 });
  });
});
