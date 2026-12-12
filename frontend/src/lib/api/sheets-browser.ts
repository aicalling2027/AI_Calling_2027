import type {
  SheetInput,
  SheetPreview,
  SheetSource,
  SheetSyncAllResult,
  SheetSyncResult,
} from "./sheets";

/**
 * Browser-side Google Sheets client. The page calls the Route Handlers under
 * `/api/sheets`, which hold the backend token; `./sheets` is server-only.
 */

export type {
  SheetInput,
  SheetPreview,
  SheetSource,
  SheetSyncAllResult,
  SheetSyncResult,
};

type ErrorEnvelope = { error?: { message?: string } };

async function request<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, { cache: "no-store", ...init });
  const body = (await response.json().catch(() => null)) as (T & ErrorEnvelope) | null;
  if (!response.ok || body === null) {
    throw new Error(body?.error?.message ?? `The request failed (${response.status}).`);
  }
  return body;
}

export async function listSheetSources(): Promise<SheetSource[]> {
  const body = await request<{ items?: SheetSource[] }>("/api/sheets");
  return body.items ?? [];
}

export async function addSheetSource(input: SheetInput): Promise<SheetSource> {
  const body = await request<{ source: SheetSource }>("/api/sheets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return body.source;
}

export async function updateSheetSource(
  id: string,
  patch: Partial<SheetInput>,
): Promise<SheetSource> {
  const body = await request<{ source: SheetSource }>(`/api/sheets/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  return body.source;
}

export async function deleteSheetSource(id: string): Promise<void> {
  await request<{ message: string }>(`/api/sheets/${id}`, { method: "DELETE" });
}

export async function previewSheet(input: {
  sheet_url: string;
  tab?: string | null;
  gid?: string | null;
}): Promise<SheetPreview> {
  return request<SheetPreview>("/api/sheets/preview", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export async function syncSheetSource(id: string): Promise<SheetSyncResult> {
  return request<SheetSyncResult>(`/api/sheets/${id}/sync`, { method: "POST" });
}

export async function syncAllSheets(): Promise<SheetSyncAllResult> {
  return request<SheetSyncAllResult>("/api/sheets/sync", { method: "POST" });
}
