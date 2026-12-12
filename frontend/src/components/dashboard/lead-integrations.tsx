"use client";

import Image from "next/image";
import * as React from "react";
import { ChevronDown, Loader2, RefreshCw } from "lucide-react";

import { GoogleSheetsWorkspace } from "@/components/dashboard/google-sheets/google-sheets-workspace";
import { StatusBadge } from "@/components/dashboard/ui/kit";
import {
  connectIntegration,
  disconnectIntegration,
  listIntegrations,
  syncIntegration,
  type Integration,
} from "@/lib/api/integrations-browser";
import { listSheetSources, type SheetSource } from "@/lib/api/sheets-browser";
import { cn } from "@/lib/utils";

type Provider = {
  code: string;
  name: string;
  description: string;
  /** Official brand mark, stored under public/integrations. */
  icon: string;
};

/** Shown in this order, matching the portal list the product team uses. */
const PROVIDERS: Provider[] = [
  {
    code: "justdial",
    name: "JustDial",
    description: "Auto-import leads from JustDial",
    icon: "/integrations/justdial.png",
  },
  {
    code: "facebook",
    name: "Facebook",
    description: "Auto-import leads from Facebook & Instagram lead forms",
    icon: "/integrations/facebook.png",
  },
  {
    code: "zoho_crm",
    name: "Zoho CRM",
    description: "Auto-import leads pushed from Zoho CRM workflows",
    icon: "/integrations/zoho.png",
  },
  {
    code: "magicbricks",
    name: "MagicBricks",
    description: "Auto-import leads from MagicBricks",
    icon: "/integrations/magicbricks.png",
  },
  {
    code: "99acres",
    name: "99acres",
    description: "Auto-import leads from 99acres",
    icon: "/integrations/99acres.png",
  },
  {
    code: "indiamart",
    name: "IndiaMART",
    description: "Auto-import leads from IndiaMART",
    icon: "/integrations/indiamart.png",
  },
  {
    code: "housing_com",
    name: "Housing.com",
    description: "Auto-import leads from Housing.com",
    icon: "/integrations/housing.png",
  },
  {
    code: "sulekha",
    name: "Sulekha",
    description: "Auto-import leads from Sulekha",
    icon: "/integrations/sulekha.png",
  },
  {
    code: "tradeindia",
    name: "TradeIndia",
    description: "Auto-import leads from TradeIndia",
    icon: "/integrations/tradeindia.png",
  },
  {
    code: "knowlarity",
    name: "Knowlarity",
    description: "Sync agents and call logs from Knowlarity",
    icon: "/integrations/knowlarity.png",
  },
  {
    code: "callerdesk",
    name: "CallerDesk",
    description: "Click-to-call and call logs from CallerDesk",
    icon: "/integrations/callerdesk.png",
  },
  {
    code: "maqsam",
    name: "Maqsam",
    description: "Click-to-call and call logs from Maqsam",
    icon: "/integrations/maqsam.png",
  },
];

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function connectedOn(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}

function Tile({ icon, label }: { icon: string; label: string }) {
  return (
    <span
      className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-hairline bg-white"
      title={label}
    >
      <Image
        src={icon}
        alt=""
        width={32}
        height={32}
        className="size-8 rounded-[5px] object-contain"
      />
    </span>
  );
}

/**
 * Lead sources the employee can work through. The Google Sheets row opens the
 * full importer in place; the portal rows activate a workspace connection.
 */
export function LeadIntegrations() {
  const [sheetsOpen, setSheetsOpen] = React.useState(false);
  const [sources, setSources] = React.useState<SheetSource[]>([]);
  const [rows, setRows] = React.useState<Integration[]>([]);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [managing, setManaging] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const refreshSources = React.useCallback(async () => {
    try {
      setSources(await listSheetSources());
    } catch {
      // The count is a convenience; the importer itself reports its errors.
    }
  }, []);

  const refreshRows = React.useCallback(async () => {
    try {
      setRows(await listIntegrations());
    } catch (error) {
      setNotice(messageOf(error));
    }
  }, []);

  React.useEffect(() => {
    void refreshSources();
    void refreshRows();
  }, [refreshSources, refreshRows]);

  const byProvider = new Map(rows.map((row) => [row.provider, row]));

  const activate = async (provider: Provider) => {
    setBusy(provider.code);
    setNotice(null);
    try {
      const saved = await connectIntegration(provider.code, provider.name);
      setRows((current) => [
        saved,
        ...current.filter((row) => row.provider !== provider.code),
      ]);
      setManaging(provider.code);
    } catch (error) {
      setNotice(messageOf(error));
    } finally {
      setBusy(null);
    }
  };

  const deactivate = async (provider: Provider, row: Integration) => {
    setBusy(provider.code);
    setNotice(null);
    try {
      const saved = await disconnectIntegration(row.id);
      setRows((current) => current.map((item) => (item.id === row.id ? saved : item)));
      setManaging(null);
    } catch (error) {
      setNotice(messageOf(error));
    } finally {
      setBusy(null);
    }
  };

  const check = async (provider: Provider, row: Integration) => {
    setBusy(provider.code);
    setNotice(null);
    try {
      const saved = await syncIntegration(row.id);
      setRows((current) => current.map((item) => (item.id === row.id ? saved : item)));
    } catch (error) {
      setNotice(messageOf(error));
    } finally {
      setBusy(null);
    }
  };

  const sheetCount = sources.length;
  const leadsImported = sources.reduce((sum, source) => sum + source.last_imported, 0);
  const sheetsReady = sheetCount > 0;

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-line bg-surface">
        <div className="flex items-center gap-3 p-4">
          <button
            type="button"
            onClick={() => setSheetsOpen((open) => !open)}
            aria-label={sheetsOpen ? "Hide Google Sheets settings" : "Show Google Sheets settings"}
            aria-expanded={sheetsOpen}
            className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-hairline bg-white transition-shadow hover:shadow-sm"
          >
            <Image
              src="/integrations/google-sheets.png"
              alt=""
              width={28}
              height={28}
              className="size-7 object-contain"
            />
          </button>
          <button
            type="button"
            onClick={() => setSheetsOpen((open) => !open)}
            className="min-w-0 flex-1 text-left"
          >
            <p className="text-sm font-semibold text-ink">Google Sheets</p>
            <p className="mt-0.5 text-xs text-ink-soft">
              {sheetsReady
                ? `${leadsImported.toLocaleString("en-IN")} leads imported · ${sheetCount} sheet${sheetCount === 1 ? "" : "s"}`
                : "Auto-import leads from a spreadsheet"}
            </p>
          </button>
          {sheetsReady ? (
            <StatusBadge variant="success">Active</StatusBadge>
          ) : (
            <StatusBadge variant="secondary">Not connected</StatusBadge>
          )}
          <button
            type="button"
            onClick={() => setSheetsOpen((open) => !open)}
            aria-expanded={sheetsOpen}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line px-3 text-xs font-medium text-ink transition-colors hover:bg-mist"
          >
            Manage
            <ChevronDown
              aria-hidden
              className={cn("size-3.5 transition-transform", sheetsOpen && "rotate-180")}
            />
          </button>
        </div>
        {sheetsOpen ? (
          <div className="border-t border-hairline px-4 pb-4 pt-3">
            <GoogleSheetsWorkspace onSourcesChanged={refreshSources} />
          </div>
        ) : null}
      </section>

      <section className="rounded-xl border border-line bg-surface">
        <div className="border-b border-hairline px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">
            Available integrations ({PROVIDERS.length})
          </h2>
          <p className="mt-0.5 text-xs text-ink-soft">
            Turn on the portals and calling tools this workspace already collects leads from.
            Activation is saved for the whole workspace.
          </p>
        </div>

        {notice ? (
          <p role="alert" className="border-b border-hairline px-4 py-2 text-xs text-destructive">
            {notice}
          </p>
        ) : null}

        <ul className="divide-y divide-hairline">
          {PROVIDERS.map((provider) => {
            const row = byProvider.get(provider.code);
            const active = row?.status === "connected";
            const working = busy === provider.code;
            const open = managing === provider.code && active;

            return (
              <li key={provider.code}>
                <div className="flex items-center gap-3 px-4 py-3">
                  <Tile icon={provider.icon} label={provider.name} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink">{provider.name}</p>
                    <p className="mt-0.5 text-xs text-ink-soft">{provider.description}</p>
                    {active && row?.last_error ? (
                      <p className="mt-0.5 text-[11px] text-destructive">{row.last_error}</p>
                    ) : null}
                  </div>

                  {active ? (
                    <>
                      <StatusBadge variant="success">Active</StatusBadge>
                      <button
                        type="button"
                        onClick={() =>
                          setManaging((current) =>
                            current === provider.code ? null : provider.code,
                          )
                        }
                        aria-expanded={open}
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line px-3 text-xs font-medium text-ink transition-colors hover:bg-mist"
                      >
                        Manage
                        <ChevronDown
                          aria-hidden
                          className={cn("size-3.5 transition-transform", open && "rotate-180")}
                        />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void activate(provider)}
                      disabled={working}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-medium text-ink transition-colors hover:border-cobalt/40 hover:text-cobalt-deep disabled:opacity-60"
                    >
                      {working ? <Loader2 aria-hidden className="size-3.5 animate-spin" /> : null}
                      Activate now
                    </button>
                  )}
                </div>

                {open && row ? (
                  <div className="flex flex-wrap items-center gap-3 border-t border-hairline bg-mist-soft/40 px-4 py-2.5 text-[11px] text-ink-soft">
                    <span>Connected {connectedOn(row.created_at)}</span>
                    <span aria-hidden>·</span>
                    <span>
                      {row.last_synced_at
                        ? `Checked ${connectedOn(row.last_synced_at)}`
                        : "Not checked yet"}
                    </span>
                    <div className="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void check(provider, row)}
                        disabled={working}
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-line bg-surface px-2.5 text-[11px] font-medium text-ink transition-colors hover:bg-mist disabled:opacity-60"
                      >
                        {working ? (
                          <Loader2 aria-hidden className="size-3 animate-spin" />
                        ) : (
                          <RefreshCw aria-hidden className="size-3" />
                        )}
                        Check connection
                      </button>
                      <button
                        type="button"
                        onClick={() => void deactivate(provider, row)}
                        disabled={working}
                        className="inline-flex h-7 items-center rounded-md px-2.5 text-[11px] font-medium text-ink-soft transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-60"
                      >
                        Deactivate
                      </button>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
