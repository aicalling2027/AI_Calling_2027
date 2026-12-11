import type { Integration } from "./integrations";

/**
 * Browser-side integrations client. The Actions tab calls the Route Handlers
 * under `/api/integrations`, which hold the backend token.
 */

export type { Integration };

type ErrorEnvelope = { error?: { message?: string } };

async function request<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, { cache: "no-store", ...init });
  const body = (await response.json().catch(() => null)) as (T & ErrorEnvelope) | null;
  if (!response.ok || body === null) {
    throw new Error(body?.error?.message ?? `The request failed (${response.status}).`);
  }
  return body;
}

export async function listIntegrations(): Promise<Integration[]> {
  const body = await request<{ items?: Integration[] }>("/api/integrations");
  return body.items ?? [];
}

export async function connectIntegration(
  provider: string,
  name: string,
): Promise<Integration> {
  const body = await request<{ integration: Integration }>("/api/integrations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provider, name }),
  });
  return body.integration;
}

export async function disconnectIntegration(id: string): Promise<Integration> {
  const body = await request<{ integration: Integration }>(`/api/integrations/${id}`, {
    method: "DELETE",
  });
  return body.integration;
}

export async function syncIntegration(id: string): Promise<Integration> {
  const body = await request<{ integration: Integration }>(
    `/api/integrations/${id}/sync`,
    { method: "POST" },
  );
  return body.integration;
}
