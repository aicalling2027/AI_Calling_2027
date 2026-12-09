import { connection, NextResponse } from "next/server";

import { apiFetch } from "@/lib/api/aotms";
import { failure, type FailureScope } from "@/lib/api/respond";
import { guardSession } from "@/lib/api/session";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { DEMO_USER, userDisplayName } from "@/lib/user";

/**
 * The greeting the dashboard speaks to whoever is signed in.
 *
 * The name never travels from the browser: this handler reads it out of the
 * session it just verified, so the only thing a page can choose is the
 * language. The sentence is written by the service, which keeps the endpoint a
 * greeting and never a synthesiser someone could type into.
 */
const GREETING_SCOPE: FailureScope = {
  tag: "voice-greeting",
  code: "greeting_unavailable",
  message: "The greeting could not be spoken just now. Try again in a moment.",
};

/** A BCP-47 code, which is all the service accepts alongside a name. */
const LANGUAGE = /^[a-z]{2,3}(-[A-Z]{2})?$/;

type GreetingLine = {
  language: string;
  text: string;
  voice_id: string;
  voice_name: string;
};

async function signedInName(): Promise<string> {
  if (!isSupabaseConfigured) {
    return userDisplayName(DEMO_USER);
  }
  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  return user ? userDisplayName(user) : "";
}

function chosenLanguage(request: Request): string | null {
  const requested = new URL(request.url).searchParams.get("language");
  return requested && LANGUAGE.test(requested) ? requested : null;
}

/** The sentence and the voice, so a screen can print the greeting. */
export async function GET(request: Request) {
  await connection();

  const denied = await guardSession();
  if (denied) return denied;

  const query = new URLSearchParams({ name: await signedInName() });
  const language = chosenLanguage(request);
  if (language) query.set("language", language);

  try {
    const line = await apiFetch<GreetingLine>(`/voices/greeting?${query.toString()}`);
    return NextResponse.json(line);
  } catch (error) {
    return failure(error, GREETING_SCOPE);
  }
}

/** The same greeting, spoken through a voice native in that language. */
export async function POST(request: Request) {
  await connection();

  const denied = await guardSession();
  if (denied) return denied;

  try {
    const spoken = await apiFetch<GreetingLine & { audio_base64: string; encoding: string }>(
      "/voices/greeting",
      {
        method: "POST",
        body: { name: await signedInName(), language: chosenLanguage(request) },
      },
    );
    return NextResponse.json(spoken);
  } catch (error) {
    return failure(error, GREETING_SCOPE);
  }
}
