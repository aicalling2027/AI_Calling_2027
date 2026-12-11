import { apiFetch } from "@/lib/api/aotms";

/** A third-party connection recorded for this workspace. */
export type Integration = {
  id: string;
  organization_id: string;
  provider: string;
  name: string;
  category: string;
  status: "connected" | "disconnected" | "error" | string;
  config: Record<string, unknown>;
  last_synced_at: string | null;
  last_error: string | null;
  created_at: string;
};

type Page<T> = { items: T[] };

export async function listIntegrations(): Promise<Integration[]> {
  const page = await apiFetch<Page<Integration>>("/integrations");
  return page.items ?? [];
}

export async function connectIntegration(
  provider: string,
  name?: string,
): Promise<Integration> {
  return apiFetch<Integration>("/integrations", {
    method: "POST",
    body: { provider, name },
  });
}

export async function disconnectIntegration(id: string): Promise<Integration> {
  return apiFetch<Integration>(`/integrations/${id}`, { method: "DELETE" });
}

export async function syncIntegration(id: string): Promise<Integration> {
  return apiFetch<Integration>(`/integrations/${id}/sync`, { method: "POST" });
}
