import { connection, NextResponse } from "next/server";

import { apiBaseLabel, apiBaseUrl } from "@/lib/api/base-url";

/**
 * The accents a voice can be filed under, for one language.
 *
 * The import dialog asks this before it offers the choice: the voice service
 * refuses a clone whose accent belongs to a different language, so the list
 * the operator picks from has to be the service's own vocabulary rather than a
 * copy kept here. Nothing is spent by asking - the service caches the
 * provider's catalogue for a day - so this handler is a plain read.
 *
 * An unavailable list is not an error the dialog has to explain: the accent is
 * optional, so the answer carries no accents and the form simply does not ask.
 */
const API_BASE = apiBaseUrl();

type AccentsPayload = { accents: unknown[] | null; source: "live" | "unavailable" };

/** A BCP-47 tag or an ISO 639 code: the two shapes the service accepts. */
const LANGUAGE = /^[a-z]{2,3}(-[A-Z]{2})?$/;

export async function GET(request: Request) {
  // Live data: the provider's catalogue is not something to bake into a build.
  await connection();

  const language = new URL(request.url).searchParams.get("language");
  if (!language || !LANGUAGE.test(language)) {
    return NextResponse.json<AccentsPayload>(
      { accents: null, source: "unavailable" },
      { status: 422 },
    );
  }

  try {
    // The service answers from its own day-long cache, but a cold read is one
    // provider call, so the ceiling covers that rather than a retry loop.
    const response = await fetch(
      `${API_BASE}/api/v1/voices/accents?language=${encodeURIComponent(language)}`,
      { cache: "no-store", signal: AbortSignal.timeout(10_000) },
    );
    if (!response.ok) throw new Error(`accents ${response.status}`);

    const accents: unknown = await response.json();
    if (!Array.isArray(accents)) throw new Error("not a list of accents");

    return NextResponse.json<AccentsPayload>({ accents, source: "live" });
  } catch (error) {
    // Reachability still has to reach the logs: an unpublished AOTMS_API_URL
    // once hid behind a form that merely had fewer options.
    console.error(`[api/voices/accents] ${apiBaseLabel()} unreachable (${String(error)})`);
    return NextResponse.json<AccentsPayload>(
      { accents: null, source: "unavailable" },
      { status: 502 },
    );
  }
}
