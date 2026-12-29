import { createContext, useContext, useState, type ReactNode } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError, getWorkspace } from "@/services/api";
import type { Workspace } from "@/types/campaign";
interface WorkspaceContext extends Workspace {
  busy: boolean;
  act: <T>(fn: () => Promise<T>, message?: string) => Promise<T | undefined>;
}
const Context = createContext<WorkspaceContext | null>(null);
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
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
  return <Context.Provider value={{ ...data, busy, act }}>{children}</Context.Provider>;
}
export function useWorkspace() {
  const context = useContext(Context);
  if (!context) throw new Error("Workspace provider is required");
  return context;
}
