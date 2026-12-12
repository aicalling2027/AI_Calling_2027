"use client";

import * as React from "react";
import { FileSpreadsheet, Loader2, Play, Plus, RefreshCw, Trash2 } from "lucide-react";

import {
  EmptyState,
  Field,
  Modal,
  StatTile,
  StatusBadge,
  TextInput,
} from "@/components/dashboard/ui/kit";
import {
  addSheetSource,
  deleteSheetSource,
  listSheetSources,
  previewSheet,
  syncAllSheets,
  syncSheetSource,
  updateSheetSource,
  type SheetInput,
  type SheetPreview,
  type SheetSource,
} from "@/lib/api/sheets-browser";

type FormState = {
  label: string;
  sheetUrl: string;
  tab: string;
  gid: string;
  autoSync: boolean;
  intervalMinutes: string;
};

const EMPTY_FORM: FormState = {
  label: "",
  sheetUrl: "",
  tab: "",
  gid: "",
  autoSync: false,
  intervalMinutes: "5",
};

const MAPPING_FIELDS: { key: string; label: string }[] = [
  { key: "name", label: "Name" },
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email" },
  { key: "city", label: "City" },
  { key: "company", label: "Company" },
  { key: "course", label: "Course / interest" },
  { key: "remarks", label: "Remarks" },
  { key: "id", label: "Sheet row id" },
];

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function formatWhen(value: string | null): string {
  if (!value) return "Never synced";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
}

function shortWhen(value: string | null): string {
  if (!value) return "Not yet";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const cleanMapping = (mapping: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(mapping).filter(([, header]) => header));

function statusBadge(source: SheetSource) {
  if (source.last_status === "success") {
    return <StatusBadge variant="success">Synced</StatusBadge>;
  }
  if (source.last_status === "failed") {
    return <StatusBadge variant="danger">Failed</StatusBadge>;
  }
  return <StatusBadge variant="secondary">Not synced yet</StatusBadge>;
}

/**
 * The Google Sheets import surface. Rendered inside the New employee build
 * flow; it owns its data fetching, editor and sync actions.
 */
export function GoogleSheetsWorkspace({
  onSourcesChanged,
}: {
  /** Let the collapsed header refresh its "leads imported" summary. */
  onSourcesChanged?: () => void;
} = {}) {
  const [sources, setSources] = React.useState<SheetSource[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<SheetSource | null>(null);
  const [form, setForm] = React.useState<FormState>(EMPTY_FORM);
  const [mapping, setMapping] = React.useState<Record<string, string>>({});
  const [preview, setPreview] = React.useState<SheetPreview | null>(null);

  const refresh = React.useCallback(async () => {
    try {
      setSources(await listSheetSources());
      onSourcesChanged?.();
    } catch (error) {
      setNotice(messageOf(error));
    } finally {
      setLoading(false);
    }
  }, [onSourcesChanged]);

  React.useEffect(() => {
    void refresh();
  }, [refresh]);

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setMapping({});
    setPreview(null);
    setFormError(null);
    setEditorOpen(true);
  };

  const openEdit = (source: SheetSource) => {
    setEditing(source);
    setForm({
      label: source.label,
      sheetUrl: source.sheet_url,
      tab: source.tab ?? "",
      gid: source.gid ?? "",
      autoSync: source.auto_sync,
      intervalMinutes: String(source.interval_minutes),
    });
    setMapping(source.mapping ?? {});
    setPreview(null);
    setFormError(null);
    setEditorOpen(true);
  };

  /** A pasted link carries its own tab id (`#gid=`) and sometimes a tab name. */
  const onSheetUrl = (value: string) => {
    const next = { ...form, sheetUrl: value };
    const gid = /[#&?]gid=(\d+)/.exec(value)?.[1];
    if (gid) next.gid = gid;
    const tab = /[#&?]sheet=([^&#]+)/.exec(value)?.[1];
    if (tab && !next.tab) next.tab = decodeURIComponent(tab);
    setForm(next);
  };

  const runPreview = async () => {
    if (!form.sheetUrl.trim()) {
      setFormError("Paste the Google Sheet link first.");
      return;
    }
    setBusy("preview");
    setFormError(null);
    try {
      const result = await previewSheet({
        sheet_url: form.sheetUrl.trim(),
        tab: form.tab.trim() || null,
        gid: form.gid.trim() || null,
      });
      setPreview(result);
      setMapping((current) =>
        Object.keys(current).length > 0 ? current : result.mapping,
      );
      if (result.total_rows === 0) {
        setFormError("The sheet was read but has no data rows yet.");
      }
    } catch (error) {
      setPreview(null);
      setFormError(messageOf(error));
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (!form.sheetUrl.trim()) {
      setFormError("Paste the Google Sheet link first.");
      return;
    }
    setBusy("form");
    setFormError(null);
    const payload: SheetInput = {
      label: form.label.trim() || undefined,
      sheet_url: form.sheetUrl.trim(),
      tab: form.tab.trim() || null,
      gid: form.gid.trim() || null,
      auto_sync: form.autoSync,
      interval_minutes: Math.min(1440, Math.max(1, Number(form.intervalMinutes) || 5)),
      mapping: cleanMapping(mapping),
    };
    try {
      if (editing) {
        await updateSheetSource(editing.id, payload);
      } else {
        await addSheetSource(payload);
      }
      setEditorOpen(false);
      await refresh();
      setNotice(editing ? "Sheet updated." : "Sheet added.");
    } catch (error) {
      setFormError(messageOf(error));
    } finally {
      setBusy(null);
    }
  };

  const syncNow = async (source: SheetSource) => {
    setBusy(source.id);
    setNotice(null);
    try {
      const result = await syncSheetSource(source.id);
      await refresh();
      setNotice(
        `"${source.label}": imported ${result.imported} lead(s), skipped ${result.skipped} (duplicates or missing phone).`,
      );
    } catch (error) {
      await refresh();
      setNotice(messageOf(error));
    } finally {
      setBusy(null);
    }
  };

  const importAll = async () => {
    setBusy("all");
    setNotice(null);
    try {
      const result = await syncAllSheets();
      await refresh();
      const failed = result.failed ? `, ${result.failed} failed` : "";
      setNotice(
        `Imported ${result.imported} lead(s), skipped ${result.skipped} across ${result.synced} sheet(s)${failed}.`,
      );
    } catch (error) {
      setNotice(messageOf(error));
    } finally {
      setBusy(null);
    }
  };

  const toggleAuto = async (source: SheetSource, enabled: boolean) => {
    setBusy(source.id);
    try {
      await updateSheetSource(source.id, { auto_sync: enabled });
      await refresh();
    } catch (error) {
      setNotice(messageOf(error));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (source: SheetSource) => {
    if (!window.confirm(`Remove "${source.label}"? Leads already imported are kept.`)) {
      return;
    }
    setBusy(source.id);
    try {
      await deleteSheetSource(source.id);
      await refresh();
      setNotice("Sheet removed.");
    } catch (error) {
      setNotice(messageOf(error));
    } finally {
      setBusy(null);
    }
  };

  const autoCount = sources.filter((source) => source.auto_sync).length;
  const totalImported = sources.reduce((sum, source) => sum + source.last_imported, 0);
  const totalSkipped = sources.reduce((sum, source) => sum + source.last_skipped, 0);
  const lastSync = sources.reduce<string | null>((latest, source) => {
    if (!source.last_synced_at) return latest;
    return !latest || source.last_synced_at > latest ? source.last_synced_at : latest;
  }, null);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => void importAll()}
          disabled={busy !== null || sources.length === 0}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-medium text-ink transition-colors hover:bg-surface disabled:opacity-60"
        >
          {busy === "all" ? (
            <Loader2 aria-hidden className="size-3.5 animate-spin" />
          ) : (
            <RefreshCw aria-hidden className="size-3.5" />
          )}
          Import all
        </button>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-cobalt px-3 text-xs font-medium text-white transition-colors hover:bg-cobalt-deep"
        >
          <Plus aria-hidden className="size-3.5" />
          Add a sheet
        </button>
      </div>

      {notice ? (
        <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink">
          {notice}
        </div>
      ) : null}

      {!loading && sources.length > 0 ? (
        <div className="grid grid-cols-2 gap-3">
          <StatTile
            label="Sheets"
            value={String(sources.length)}
            hint={`${autoCount} auto-syncing`}
          />
          <StatTile
            label="Leads imported"
            value={String(totalImported)}
            hint="From the last sync"
          />
          <StatTile
            label="Rows skipped"
            value={String(totalSkipped)}
            hint="Duplicates or no phone"
          />
          <StatTile label="Last sync" value={shortWhen(lastSync)} hint="Across sheets" />
        </div>
      ) : null}

      {loading ? (
        <p className="flex items-center gap-2 text-xs text-ink-soft">
          <Loader2 aria-hidden className="size-3.5 animate-spin" /> Loading sheet sources...
        </p>
      ) : sources.length === 0 ? (
        <EmptyState
          icon={<FileSpreadsheet aria-hidden className="size-5" />}
          title="No Google Sheets connected yet"
          description="Add a sheet link, preview its columns, then import its rows as leads. You can turn on auto-sync so new rows arrive on their own."
          action={
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-cobalt px-3 text-xs font-medium text-white transition-colors hover:bg-cobalt-deep"
            >
              <Plus aria-hidden className="size-3.5" /> Add a sheet
            </button>
          }
        />
      ) : (
        <div className="grid gap-3">
          {sources.map((source) => (
            <div key={source.id} className="rounded-lg border border-line bg-surface p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{source.label}</p>
                  <p className="mt-0.5 truncate text-xs text-ink-soft">
                    {source.tab ? `Tab: ${source.tab}` : `Sheet ${source.spreadsheet_id}`}
                    {source.gid ? ` (gid ${source.gid})` : ""}
                  </p>
                </div>
                {statusBadge(source)}
              </div>

              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-ink-soft">
                <div>
                  <dt className="font-semibold text-ink">Last sync</dt>
                  <dd>{formatWhen(source.last_synced_at)}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-ink">Last result</dt>
                  <dd>
                    {source.last_imported} imported / {source.last_skipped} skipped
                  </dd>
                </div>
              </dl>

              {source.last_error ? (
                <p className="mt-2 rounded-md bg-destructive/10 px-2 py-1.5 text-xs text-destructive">
                  {source.last_error}
                </p>
              ) : null}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <label className="flex items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={source.auto_sync}
                    onChange={(event) => void toggleAuto(source, event.target.checked)}
                    disabled={busy === source.id}
                  />
                  Auto-sync every {source.interval_minutes} min
                </label>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void syncNow(source)}
                    disabled={busy === source.id}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-cobalt px-3 text-xs font-medium text-white transition-colors hover:bg-cobalt-deep disabled:opacity-60"
                  >
                    {busy === source.id ? (
                      <Loader2 aria-hidden className="size-3.5 animate-spin" />
                    ) : (
                      <Play aria-hidden className="size-3.5" />
                    )}
                    Import now
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(source)}
                    className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-xs font-medium text-ink transition-colors hover:bg-mist"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(source)}
                    disabled={busy === source.id}
                    aria-label={`Remove ${source.label}`}
                    className="inline-flex size-8 items-center justify-center rounded-lg border border-line text-ink-soft transition-colors hover:bg-mist hover:text-destructive disabled:opacity-60"
                  >
                    <Trash2 aria-hidden className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? "Edit sheet" : "Add a Google Sheet"}
        description="Copy the sheet link from the browser. The sheet must be shared as 'Anyone with the link - Viewer'."
        footer={
          <>
            <button
              type="button"
              onClick={runPreview}
              disabled={busy !== null}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3.5 text-sm font-medium text-ink transition-colors hover:bg-mist disabled:opacity-60"
            >
              {busy === "preview" ? (
                <Loader2 aria-hidden className="size-4 animate-spin" />
              ) : (
                <RefreshCw aria-hidden className="size-4" />
              )}
              Test and preview
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={busy !== null}
              className="inline-flex h-9 items-center rounded-lg bg-cobalt px-3.5 text-sm font-medium text-white transition-colors hover:bg-cobalt-deep disabled:opacity-60"
            >
              {busy === "form" ? "Saving..." : editing ? "Save changes" : "Add sheet"}
            </button>
          </>
        }
      >
        <Field label="Sheet link" htmlFor="sheet-url">
          <TextInput
            id="sheet-url"
            value={form.sheetUrl}
            onChange={(event) => onSheetUrl(event.target.value)}
            placeholder="https://docs.google.com/spreadsheets/d/..."
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Label" htmlFor="sheet-label" hint="Shown on the card. Optional.">
            <TextInput
              id="sheet-label"
              value={form.label}
              onChange={(event) => setForm({ ...form, label: event.target.value })}
              placeholder="Renewals list"
            />
          </Field>
          <Field label="Tab name" htmlFor="sheet-tab" hint="Empty means the first tab.">
            <TextInput
              id="sheet-tab"
              value={form.tab}
              onChange={(event) => setForm({ ...form, tab: event.target.value })}
              placeholder="Leads"
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Tab id (gid)" htmlFor="sheet-gid" hint="Optional, from the sheet URL.">
            <TextInput
              id="sheet-gid"
              value={form.gid}
              onChange={(event) => setForm({ ...form, gid: event.target.value })}
              placeholder="0"
            />
          </Field>
          <Field label="Auto-sync interval" htmlFor="sheet-interval" hint="Minutes between syncs.">
            <TextInput
              id="sheet-interval"
              type="number"
              min={1}
              max={1440}
              value={form.intervalMinutes}
              onChange={(event) => setForm({ ...form, intervalMinutes: event.target.value })}
            />
          </Field>
        </div>

        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={form.autoSync}
            onChange={(event) => setForm({ ...form, autoSync: event.target.checked })}
          />
          Import new rows automatically
        </label>

        {Object.keys(cleanMapping(mapping)).length > 0 && !preview ? (
          <p className="text-xs text-ink-soft">
            Saved mapping:{" "}
            {MAPPING_FIELDS.filter((field) => mapping[field.key])
              .map((field) => `${field.label} ← ${mapping[field.key]}`)
              .join(", ")}
          </p>
        ) : null}

        {formError ? <p className="text-xs text-destructive">{formError}</p> : null}

        {preview ? (
          <div className="rounded-lg border border-line bg-mist-soft p-3">
            <p className="text-xs font-semibold text-ink">
              {preview.total_rows} data row(s) found - {preview.callable_rows} have a usable
              phone, {preview.skipped_rows} will be skipped.
            </p>
            {preview.headers.length > 0 ? (
              <div className="mt-3 space-y-1.5">
                <p className="text-xs font-semibold text-ink">Column mapping</p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {MAPPING_FIELDS.map((field) => (
                    <label
                      key={field.key}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-ink-soft">{field.label}</span>
                      <select
                        aria-label={`${field.label} column`}
                        value={mapping[field.key] ?? ""}
                        onChange={(event) =>
                          setMapping({ ...mapping, [field.key]: event.target.value })
                        }
                        className="h-7 min-w-0 max-w-44 rounded-md border border-line bg-surface px-1.5 text-xs text-ink"
                      >
                        <option value="">Auto / none</option>
                        {preview.headers.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                <p className="text-xs text-ink-soft/80">
                  Auto matches the sheet's header names. A fixed mapping is saved with
                  the sheet and used on every import.
                </p>
              </div>
            ) : null}
            {preview.sample.length > 0 ? (
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-max text-left text-xs">
                  <thead>
                    <tr className="text-ink-soft">
                      {preview.headers.map((header) => (
                        <th key={header} className="px-2 py-1 font-semibold">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.sample.map((row, index) => (
                      <tr key={index} className="border-t border-line">
                        {preview.headers.map((header) => (
                          <td key={header} className="max-w-40 truncate px-2 py-1 text-ink">
                            {row[header] ?? ""}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
