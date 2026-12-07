import { connection, NextResponse } from "next/server";

import { apiBaseLabel, apiBaseUrl } from "@/lib/api/base-url";

/**
 * Public voice catalogue behind `/voices`.
 *
 * The browser only ever talks to this origin: the FastAPI service URL stays
 * server-side, and CORS never has to be widened for the marketing domain.
 * Point `AOTMS_API_URL` at the deployed API in production.
 */
const API_BASE = apiBaseUrl();

type VoicePayload = { items: unknown[]; source: "live" };

export async function GET() {
  // Live data: never bake a build-time snapshot of the catalogue into the app.
  await connection();

  try {
    // The service reads the provider's library on a cache of its own, so this
    // ceiling only has to cover one cold read of the catalogue, not a call.
    const response = await fetch(`${API_BASE}/api/v1/voices`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`voices ${response.status}`);

    const items: unknown = await response.json();
    if (!Array.isArray(items) || items.length === 0) throw new Error("empty library");

    return NextResponse.json<VoicePayload>({ items, source: "live" });
  } catch (error) {
    // There is no bundled copy to fall back to: the library lives at the
    // provider, so an outage is reported and `/voices` says so. The reason
    // still has to reach the deployment logs, because a silent failure once
    // hid a missing AOTMS_API_URL for weeks.
    console.error(`[api/voices] ${apiBaseLabel()} unreachable (${String(error)})`);
    return NextResponse.json(
      { items: null, source: "unavailable" },
      { status: 502 },
    );
  }
}
