"use client";

import * as React from "react";
import { Loader2, Pause, Play } from "lucide-react";

import { CategoryDropdown } from "@/components/dashboard/ui/category-dropdown";
import { buttonVariants } from "@/components/ui/button";
import { nativeName, VOICE_LANGUAGES } from "@/content/voice-catalogue";

/** The language last greeted in, so the second visit greets in the same one. */
const LANGUAGE_KEY = "aotms.greeting-language";

/** What the service answers with, before and after the audio exists. */
type GreetingLine = {
  language: string;
  text: string;
  voice_id: string;
  voice_name: string;
  /** True when that voice is a native of the language it is greeting in. */
  native: boolean;
};

type SpokenGreeting = GreetingLine & { audio_base64: string; encoding: string };

/**
 * The greeting, spoken to the person signed in.
 *
 * The name is not a prop: the route handler reads it from the session it
 * verified, so this component chooses a language and nothing else. What it
 * demonstrates is the premium band - a greeting in Telugu is spoken by a voice
 * that is a Telugu native, not by one styled into it.
 */
export function GreetingVoice() {
  const [language, setLanguage] = React.useState("en-IN");
  const [line, setLine] = React.useState<GreetingLine | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [speaking, setSpeaking] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const languageLabel =
    VOICE_LANGUAGES.find((item) => item.code === language)?.label ?? language;

  // Storage is read after the first paint: there is no language in the session
  // to read on the server, and a stored one must not change the prerender.
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = window.localStorage.getItem(LANGUAGE_KEY);
        if (stored && VOICE_LANGUAGES.some((item) => item.code === stored)) {
          setLanguage(stored);
        }
      } catch {
        // Private mode: the greeting simply starts in the default language.
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // The sentence is the service's, so it is read when the language changes
  // rather than kept in two places. This call is cheap: nothing is spoken yet.
  React.useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(
          `/api/voices/greeting?language=${encodeURIComponent(language)}`,
        );
        if (!response.ok) throw new Error(`greeting ${response.status}`);
        const payload = (await response.json()) as GreetingLine;
        if (cancelled) return;
        setLine(payload);
        setFailed(false);
      } catch {
        if (cancelled) return;
        setLine(null);
        setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [language]);

  React.useEffect(() => () => audioRef.current?.pause(), []);

  const stop = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    setSpeaking(false);
  };

  const chooseLanguage = (next: string) => {
    if (next === language) return;
    stop();
    setNotice(null);
    setLanguage(next);
    try {
      window.localStorage.setItem(LANGUAGE_KEY, next);
    } catch {
      // Remembering the language is a convenience, never a promise.
    }
  };

  const speak = async () => {
    if (loading) return;
    if (speaking) {
      stop();
      return;
    }

    setLoading(true);
    setNotice(null);
    try {
      const response = await fetch(
        `/api/voices/greeting?language=${encodeURIComponent(language)}`,
        { method: "POST" },
      );
      const payload = (await response.json().catch(() => null)) as
        | (SpokenGreeting & { error?: { message?: string } })
        | null;
      if (!response.ok || !payload?.audio_base64) {
        throw new Error(payload?.error?.message ?? `greeting ${response.status}`);
      }

      const audio = new Audio(
        `data:audio/${payload.encoding === "wav" ? "wav" : "mpeg"};base64,${payload.audio_base64}`,
      );
      audio.addEventListener("ended", () => setSpeaking(false));
      audioRef.current = audio;
      await audio.play();
      setSpeaking(true);
      // The spoken copy and the printed one come from the same answer, so they
      // cannot drift apart while the audio is playing.
      setLine({
        language: payload.language,
        text: payload.text,
        voice_id: payload.voice_id,
        voice_name: payload.voice_name,
        native: payload.native,
      });
    } catch (cause) {
      setSpeaking(false);
      setNotice(
        cause instanceof Error && cause.message
          ? `The greeting did not play. ${cause.message}`
          : "The greeting did not play. Try again in a moment.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-label="Spoken greeting" className="mt-3">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
        <button
          type="button"
          onClick={() => void speak()}
          disabled={failed || loading}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          {loading ? (
            <Loader2 aria-hidden className="animate-spin" />
          ) : speaking ? (
            <Pause aria-hidden />
          ) : (
            <Play aria-hidden />
          )}
          {speaking ? "Stop" : "Hear it"}
        </button>

        {line ? (
          <p
            lang={line.language}
            className="min-w-0 text-sm leading-relaxed font-medium text-ink"
          >
            {line.text}
          </p>
        ) : (
          <p className="text-sm leading-relaxed text-ink-soft">
            {failed
              ? "The greeting could not be written just now."
              : "Reading the greeting…"}
          </p>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <CategoryDropdown
          label="Greeting language"
          value={language}
          onChange={chooseLanguage}
          size="sm"
          className="w-40"
          options={VOICE_LANGUAGES.map((item) => ({
            value: item.code,
            label: item.label,
            description: nativeName(item.code),
            badge: nativeName(item.code).slice(0, 1),
          }))}
        />
        <p className="text-[11px] text-ink-soft">
          {notice
            ? notice
            : line
              ? line.native
                ? `${line.voice_name} speaks ${languageLabel} as a native, so the greeting lands the way a ${languageLabel} speaker says it.`
                : `${line.voice_name} reads ${languageLabel} in its own accent; the library has no native of it right now.`
              : `A ${languageLabel} native voice will speak this, once the library answers.`}
        </p>
      </div>
    </section>
  );
}
