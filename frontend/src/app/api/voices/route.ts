import { connection, NextResponse } from "next/server";

import { apiFetch } from "@/lib/api/aotms";
import { apiBaseLabel, apiBaseUrl } from "@/lib/api/base-url";
import { failure, type FailureScope } from "@/lib/api/respond";
import { guardSession } from "@/lib/api/session";

/**
 * The dashboard's voice library, proxied from the speech service.
 *
 * The browser only ever talks to this origin: the FastAPI service URL stays
 * server-side, and CORS never has to be widened for the dashboard. Point
 * `AOTMS_API_URL` at the deployed API in production.
 *
 * Reading is open to the page; importing is not, because it spends the
 * workspace's provider quota and adds a voice everyone here can assign.
 */
const API_BASE = apiBaseUrl();

const VOICES_SCOPE: FailureScope = {
  tag: "voices",
  code: "voices_unavailable",
  message: "The voice service is unavailable. Try again in a moment.",
};

type VoicePayload = { items: unknown[]; source: "live" };

/** A provider voice id. Anything else is not worth forwarding upstream. */
const VOICE_ID = /^[a-z0-9][a-z0-9_-]{1,64}$/i;

/** Say what the caller has to fix, in the words of the form they just filled. */
const refuse = (message: string) =>
  NextResponse.json({ error: { code: "validation_error", message } }, { status: 422 });

export async function GET(request: Request) {
  // Live data: never bake a build-time snapshot of the catalogue into the app.
  await connection();

  // The catalogue is trimmed to a readable length, so a screen may name the
  // voices it is already showing (the employee's current one) and have them
  // listed regardless of the cut.
  const include = new URL(request.url).searchParams
    .getAll("include")
    .filter((id) => VOICE_ID.test(id))
    .slice(0, 20);
  const query = include.length
    ? `?${include.map((id) => `include=${encodeURIComponent(id)}`).join("&")}`
    : "";

  try {
    // The service reads the provider's library on a cache of its own, so this
    // ceiling only has to cover one cold read of the catalogue, not a call.
    const response = await fetch(`${API_BASE}/api/v1/voices${query}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`voices ${response.status}`);

    const items: unknown = await response.json();
    if (!Array.isArray(items) || items.length === 0) throw new Error("empty library");

    return NextResponse.json<VoicePayload>({ items, source: "live" });
  } catch (error) {
    // There is no bundled copy to fall back to: the library lives at the
    // provider, so an outage is reported and the picker says so. The reason
    // still has to reach the deployment logs, because a silent failure once
    // hid a missing AOTMS_API_URL for weeks.
    console.error(`[api/voices] ${apiBaseLabel()} unreachable (${String(error)})`);
    return NextResponse.json(
      { items: null, source: "unavailable" },
      { status: 502 },
    );
  }
}

/**
 * Clone one uploaded recording into this workspace's own library.
 *
 * The upload is forwarded as it arrived - one `clip`, plus the name, the
 * language and the optional labels - so the service, not this handler, decides
 * what a usable recording is and which accent belongs to which language. Its
 * refusals already name what to change, so they are passed through rather than
 * restated here.
 */
export async function POST(request: Request) {
  await connection();

  const denied = await guardSession();
  if (denied) return denied;

  let incoming: FormData;
  try {
    incoming = await request.formData();
  } catch {
    return refuse("The recording could not be read. Attach an audio file and try again.");
  }

  const clip = incoming.get("clip");
  const name = incoming.get("name");
  const language = incoming.get("language");
  const tagline = incoming.get("tagline");
  const accent = incoming.get("accent");

  if (!(clip instanceof File) || clip.size === 0) {
    return refuse("Attach a recording of the voice to import.");
  }
  if (typeof name !== "string" || !name.trim()) {
    return refuse("Give the imported voice a name.");
  }

  const form = new FormData();
  // The filename is part of the contract: the format is read from it, so a
  // File that arrived without one still gets a usable name.
  form.append("clip", clip, clip.name || "take.webm");
  form.append("name", name.trim());
  if (typeof language === "string" && language) form.append("language", language);
  // Empty labels are left out rather than sent blank: the provider stores what
  // it is given, and a stray empty tagline is still a caption to clear later.
  if (typeof tagline === "string" && tagline.trim()) {
    form.append("tagline", tagline.trim());
  }
  if (typeof accent === "string" && accent.trim()) {
    form.append("accent", accent.trim());
  }

  try {
    const voice = await apiFetch<unknown>("/voices", { method: "POST", form });
    return NextResponse.json({ voice }, { status: 201 });
  } catch (error) {
    return failure(error, VOICES_SCOPE);
  }
}
