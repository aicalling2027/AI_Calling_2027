import { apiFetch } from "@/lib/api/aotms";

/** A spreadsheet this workspace imports leads from. */
export type SheetSource = {
  id: string;
  label: string;
  sheet_url: string;
  spreadsheet_id: string;
  tab: string | null;
  gid: string | null;
  auto_sync: boolean;
  interval_minutes: number;
  mapping: Record<string, string>;
  last_synced_at: string | null;
  last_status: string | null;
  last_imported: number;
  last_skipped: number;
  last_error: string | null;
  created_at: string | null;
};

export type SheetPreview = {
  spreadsheet_id: string | null;
  sheet_name: string | null;
  gid: string | null;
  headers: string[];
  mapping: Record<string, string>;
  sample: Record<string, string>[];
  total_rows: number;
  callable_rows: number;
  skipped_rows: number;
};

export type SheetInput = {
  label?: string;
  sheet_url: string;
  tab?: string | null;
  gid?: string | null;
  auto_sync?: boolean;
  interval_minutes?: number;
  mapping?: Record<string, string>;
};

export type SheetSyncResult = {
  imported: number;
  skipped: number;
  source: SheetSource;
};

export type SheetSyncAllResult = {
  imported: number;
  skipped: number;
  synced: number;
  failed: number;
  results: {
    source_id: string;
    label: string | null;
    imported: number;
    skipped: number;
    status: "success" | "failed";
    error?: string;
  }[];
};

export async function listSheetSources(): Promise<SheetSource[]> {
  const payload = await apiFetch<{ items: SheetSource[] }>("/sheets/sources");
  return payload.items ?? [];
}

export async function addSheetSource(input: SheetInput): Promise<SheetSource> {
  return apiFetch<SheetSource>("/sheets/sources", {
    method: "POST",
    body: input,
  });
}

export async function updateSheetSource(
  id: string,
  patch: Partial<SheetInput>,
): Promise<SheetSource> {
  return apiFetch<SheetSource>(`/sheets/sources/${id}`, {
    method: "PATCH",
    body: patch,
  });
}

export async function deleteSheetSource(id: string): Promise<void> {
  await apiFetch<{ message: string }>(`/sheets/sources/${id}`, { method: "DELETE" });
}

export async function previewSheet(input: {
  sheet_url: string;
  tab?: string | null;
  gid?: string | null;
}): Promise<SheetPreview> {
  return apiFetch<SheetPreview>("/sheets/preview", { method: "POST", body: input });
}

export async function syncSheetSource(id: string): Promise<SheetSyncResult> {
  return apiFetch<SheetSyncResult>(`/sheets/sources/${id}/sync`, { method: "POST" });
}

export async function syncAllSheets(): Promise<SheetSyncAllResult> {
  return apiFetch<SheetSyncAllResult>("/sheets/sync", { method: "POST" });
}
