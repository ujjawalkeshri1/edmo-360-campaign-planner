import { createContext, useContext, useState, type ReactNode } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { api, ApiError, getWorkspace } from "@/services/api";
import type { Workspace } from "@/types/campaign";
interface WorkspaceContext extends Workspace {
  busy: boolean;
  act: <T>(fn: () => Promise<T>, message?: string) => Promise<T | undefined>;
  signOut: () => Promise<void>;
}
const Context = createContext<WorkspaceContext | null>(null);
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const router = useRouter();
  const { data } = useSuspenseQuery({
    queryKey: ["workspace"],
    queryFn: getWorkspace,
    retry: false,
    staleTime: 30_000,
  });
  const [busy, setBusy] = useState(false);
  async function act<T>(fn: () => Promise<T>, message?: string): Promise<T | undefined> {
    if (busy) return undefined;
    setBusy(true);
    try {
      const result = await fn();
      await client.invalidateQueries({ queryKey: ["workspace"] });
      if (message) toast.success(message);
      return result;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      if (
        (e instanceof ApiError && e.status === 401) ||
        (e as { status?: number }).status === 401
      ) {
        client.setQueryData(["workspace"], { user: null, campaigns: [], audit: [] });
      }
      return undefined;
    } finally {
      setBusy(false);
    }
  }
  async function signOut(): Promise<void> {
    if (busy) return;
    setBusy(true);
    try {
      await api.logout();
      let user;
      try {
        user = await api.me();
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 401)) throw error;
      }
      if (user) throw new Error("Sign out could not be confirmed. Please try again.");
      await client.cancelQueries();
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== "workspace" });
      client.setQueryData(["workspace"], { user: null, campaigns: [], audit: [] });
      await router.invalidate();
      await router.navigate({ to: "/login", replace: true });
      toast.success("You have signed out.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return <Context.Provider value={{ ...data, busy, act, signOut }}>{children}</Context.Provider>;
}
export function useWorkspace() {
  const context = useContext(Context);
  if (!context) throw new Error("Workspace provider is required");
  return context;
}
