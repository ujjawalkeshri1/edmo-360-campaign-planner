import type {
  Asset,
  AuditEvent,
  Brief,
  Campaign,
  Readiness,
  Recommendation,
  User,
  Workspace,
  WorkspaceInfo,
} from "@/types/campaign";
declare const __EDMO_VERCEL_PROXY__: boolean;
export const isMockMode =
  import.meta.env["VITE_USE_MOCK_API"] === "true" ||
  (import.meta.env.DEV && import.meta.env["VITE_USE_MOCK_API"] !== "false");
export const apiBaseUrl =
  typeof __EDMO_VERCEL_PROXY__ !== "undefined" && __EDMO_VERCEL_PROXY__
    ? "/api/v1"
    : import.meta.env["VITE_API_BASE_URL"] || "http://localhost:8000/api/v1";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  if (isMockMode) {
    const { mockRequest } = await import("@/mocks/adapter");
    return mockRequest<T>(path, method, body);
  }
  let res: Response;
  try {
    res = await fetch(`${apiBaseUrl}${path}`, {
      method,
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      ...(path === "/auth/me" ? { cache: "no-store" as const } : {}),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError(
      0,
      "Cannot connect to the campaign service. Check your FastAPI address and connection.",
    );
  }
  if (!res.ok) {
    let message = "The request failed. Please try again.";
    try {
      const error = (await res.json()) as { detail?: string | { msg: string }[]; message?: string };
      message =
        typeof error.detail === "string"
          ? error.detail
          : Array.isArray(error.detail)
            ? error.detail.map((e) => e.msg).join(" ")
            : (error.message ?? message);
    } catch {
      // Keep the default API error message when the response is not JSON.
    }
    throw new ApiError(
      res.status,
      res.status === 401 && path !== "/auth/login"
        ? "Your session has expired. Please sign in."
        : res.status === 403
          ? "Campaign planning requires the Marketing role."
          : message,
    );
  }
  if (res.status === 204) return null as T;
  return res.json() as Promise<T>;
}
async function authenticate(path: string, body: unknown): Promise<User> {
  const authenticated = await request<User>(path, "POST", body);
  let session: User | null;
  try {
    session = await request<User | null>("/auth/me");
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 401)) throw error;
    session = null;
  }
  if (!session || session.id !== authenticated.id) {
    throw new ApiError(
      0,
      "Your session could not be confirmed. Check whether your browser blocks cross-site cookies; if you registered, your account may already have been created.",
    );
  }
  return session;
}
export const api = {
  login: (email: string, password: string) => authenticate("/auth/login", { email, password }),
  register: (payload: {
    institution_name: string;
    workspace_name: string;
    full_name: string;
    email: string;
    password: string;
    confirm_password: string;
  }) => authenticate("/auth/register", payload),
  logout: () => request<null>("/auth/logout", "POST"),
  me: () => request<User | null>("/auth/me"),
  workspaces: () => request<WorkspaceInfo[]>("/workspaces"),
  currentWorkspace: () => request<WorkspaceInfo>("/workspaces/current"),
  updateWorkspace: (payload: { institution_name?: string; workspace_name?: string }) =>
    request<WorkspaceInfo>("/workspaces/current", "PATCH", payload),
  campaigns: () => request<Campaign[]>("/campaigns"),
  campaign: (id: string) => request<Campaign>(`/campaigns/${id}`),
  create: (brief: Brief) => request<Campaign>("/campaigns", "POST", brief),
  update: (id: string, brief: Brief) => request<Campaign>(`/campaigns/${id}`, "PATCH", brief),
  generateRecommendations: (id: string) =>
    request<Campaign>(`/campaigns/${id}/recommendations/generate`, "POST"),
  updateRecommendations: (id: string, recommendations: Recommendation[]) =>
    request<Campaign>(`/campaigns/${id}/recommendations`, "PATCH", { recommendations }),
  approvePlan: (id: string) =>
    request<Campaign>(`/campaigns/${id}/approve-plan`, "POST", { confirmed: true }),
  assets: (id: string) => request<Asset[]>(`/campaigns/${id}/assets`),
  generateAssets: (id: string) => request<Campaign>(`/campaigns/${id}/assets/generate`, "POST"),
  updateAsset: (id: string, content: Record<string, string>) =>
    request<Asset>(`/assets/${id}`, "PATCH", { content }),
  regenerateAsset: (id: string) => request<Asset>(`/assets/${id}/regenerate`, "POST"),
  validateAsset: (id: string) => request<Asset>(`/assets/${id}/validate`, "POST"),
  approveAsset: (id: string, expectedVersion = 1) =>
    request<Asset>(`/assets/${id}/approve`, "POST", {
      confirmed: true,
      expected_version: expectedVersion,
    }),
  readiness: (id: string) => request<Readiness>(`/campaigns/${id}/readiness`),
  launch: (id: string, expectedRevision: number, idempotencyKey: string) =>
    request<Campaign>(`/campaigns/${id}/launch`, "POST", {
      confirmed: true,
      expected_revision: expectedRevision,
      idempotency_key: idempotencyKey,
    }),
  audit: () => request<AuditEvent[]>("/audit"),
  campaignAudit: (id: string) => request<AuditEvent[]>(`/campaigns/${id}/audit`),
  parseBrief: (message: string) =>
    request<{ brief: Partial<Brief>; missing_fields: string[] }>("/assistant/parse-brief", "POST", {
      message,
    }),
};
export async function getWorkspace(): Promise<Workspace> {
  let user: User | null;
  try {
    user = await api.me();
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return { user: null, campaigns: [], audit: [] };
    throw e;
  }
  if (!user || user.role !== "MARKETING") return { user, campaigns: [], audit: [] };
  const [campaigns, audit] = await Promise.all([api.campaigns(), api.audit()]);
  return { user, campaigns, audit };
}
