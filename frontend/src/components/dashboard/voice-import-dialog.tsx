"use client";

/**
 * Importing a voice, in the three steps the product promises: record,
 * personalise, consent.
 *
 * The take is either recorded with MediaRecorder or picked from a file, and the
 * third step uploads it once. The recording *is* the voice: the import endpoint
 * clones it into this workspace, so what `onSaved` receives is a voice that can
 * be assigned straight away, not a note that one might exist later.
 *
 * The consent checkbox is mandatory because a clone without recorded permission
 * must not exist anywhere. Ten seconds is the whole take: long enough for a
 * usable persona, short enough that recording again after a stumble costs
 * nothing.
 */

import * as React from "react";
import { FileAudio, Mic, RotateCcw, Shuffle, Square } from "lucide-react";

import {
  Field,
  Modal,
  SelectInput,
  TextInput,
} from "@/components/dashboard/ui/kit";
import { buttonVariants } from "@/components/ui/button";
import { languageCodeOf, VOICE_LANGUAGES } from "@/content/voice-catalogue";
import type { VoiceSample } from "@/content/voices";
import { cn } from "@/lib/utils";

/** The take length the product promises. */
const MAX_TAKE_MS = 10_000;

/** The ceiling the import endpoint enforces, checked here so a huge file fails
 * instantly instead of after a minute of upload. */
const MAX_CLIP_BYTES = 16 * 1024 * 1024;

/** Short enough to read in about ten seconds, plain enough to read cleanly. */
const PASSAGES = [
  "The morning train leaves at seven, and the platform is already full of people on their way to work.",
  "Every good phone call starts with a clear hello, a short reason for calling, and one simple question.",
  "Our support desk answers in twelve Indian languages, and a real person reads every request that comes in.",
];

/**
 * The containers the voice service reads, by the type a recording reports.
 *
 * Anything absent - notably the `audio/mp4` Safari records - cannot be
 * imported, so it is refused here with advice rather than after an upload.
 */
const RECORDING_FORMATS: Record<string, { extension: string; mime: string }> = {
  "audio/webm": { extension: "webm", mime: "audio/webm" },
  "audio/ogg": { extension: "ogg", mime: "audio/ogg" },
  "audio/wav": { extension: "wav", mime: "audio/wav" },
  "audio/x-wav": { extension: "wav", mime: "audio/wav" },
  "audio/mpeg": { extension: "mp3", mime: "audio/mpeg" },
  "audio/flac": { extension: "flac", mime: "audio/flac" },
  "audio/x-flac": { extension: "flac", mime: "audio/flac" },
};

const STEP_LABELS = ["Record", "Personalise", "Consent"] as const;

type Phase = "idle" | "recording" | "recorded";

/** The recording on its way to becoming a voice. */
type Take = {
  blob: Blob;
  filename: string;
  /** How long the take runs. Absent when the file was picked, not recorded. */
  durationMs?: number;
};

/**
 * One accent the service will file a clone under.
 *
 * Only `id` is sent back; `name` is what the choice was printed with, so the
 * form can name the same accent in its summary.
 */
type AccentOption = { id: string; name: string };

const seconds = (value: number) => `${(value / 1000).toFixed(1)}s`;

/** `audio/webm;codecs=opus` -> `audio/webm`. */
const baseType = (value: string) => value.split(";", 1)[0].trim().toLowerCase();

const megabytes = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

const takeLabel = (take: Take) =>
  take.durationMs === undefined
    ? `${take.filename} · ${megabytes(take.blob.size)}`
    : `${seconds(take.durationMs)} recorded`;

export function VoiceImportDialog({
  onClose,
  onSaved,
  defaultLanguage,
}: {
  onClose: () => void;
  /** Called with the voice this workspace now owns. */
  onSaved: (voice: VoiceSample) => void;
  /** Language the import opens on, as the employee form stores it. */
  defaultLanguage: string;
}) {
  const [step, setStep] = React.useState<0 | 1 | 2>(0);
  const [language, setLanguage] = React.useState(
    () => languageCodeOf(defaultLanguage) ?? "en-IN",
  );
  const [passage, setPassage] = React.useState(0);
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [elapsed, setElapsed] = React.useState(0);
  const [take, setTake] = React.useState<Take | null>(null);
  const [takeUrl, setTakeUrl] = React.useState<string | null>(null);
  const [name, setName] = React.useState("");
  const [tagline, setTagline] = React.useState("");
  const [accent, setAccent] = React.useState("");
  const [accents, setAccents] = React.useState<AccentOption[]>([]);
  const [consent, setConsent] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const tickerRef = React.useRef<number | null>(null);
  const takeRef = React.useRef<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  /** Stop the microphone and the clock. Safe to call twice. */
  const release = React.useCallback(() => {
    if (tickerRef.current !== null) {
      window.clearInterval(tickerRef.current);
      tickerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.stop();
    }
    recorderRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const dropTake = React.useCallback(() => {
    if (takeRef.current) {
      URL.revokeObjectURL(takeRef.current);
      takeRef.current = null;
    }
    setTakeUrl(null);
    setTake(null);
  }, []);

  /** Make one recording the take: its preview, and what will be uploaded. */
  const adopt = React.useCallback((next: Take) => {
    if (takeRef.current) URL.revokeObjectURL(takeRef.current);
    const url = URL.createObjectURL(next.blob);
    takeRef.current = url;
    setTakeUrl(url);
    setTake(next);
    setError(null);
  }, []);

  // Mounted only while the dialog is open, so the first render is already a
  // clean sheet; unmounting is where the microphone goes back to the browser.
  React.useEffect(
    () => () => {
      release();
      if (takeRef.current) URL.revokeObjectURL(takeRef.current);
    },
    [release],
  );

  // The accents on offer belong to one language, so they are asked for again
  // whenever it changes: a stale list would offer a pairing the service
  // refuses. Nothing is shown until an answer arrives, and an unavailable list
  // simply leaves the choice out - the label is optional.
  React.useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      try {
        const response = await fetch(
          `/api/voices/accents?language=${encodeURIComponent(language)}`,
          { cache: "no-store", signal: controller.signal },
        );
        const payload = (await response.json().catch(() => null)) as
          | { accents?: unknown }
          | null;
        if (!response.ok || !Array.isArray(payload?.accents)) {
          if (!controller.signal.aborted) setAccents([]);
          return;
        }

        const options = payload.accents.flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          const entry = item as { id?: unknown; name?: unknown; locale?: unknown };
          if (typeof entry.id !== "string" || !entry.id) return [];
          // The provider's display name, when it has one; a locale still says
          // where the accent is from, which is more than the id does.
          const label = [entry.name, entry.locale, entry.id].find(
            (value): value is string => typeof value === "string" && value !== "",
          );
          return [{ id: entry.id, name: label ?? entry.id }];
        });

        setAccents(options);
        // A choice the new list does not offer would otherwise sit hidden in
        // the form and be submitted with a language change it never had.
        setAccent((chosen) =>
          chosen && !options.some((item) => item.id === chosen) ? "" : chosen,
        );
      } catch {
        if (!controller.signal.aborted) setAccents([]);
      }
    })();

    return () => controller.abort();
  }, [language]);

  const startRecording = async () => {
    setError(null);
    dropTake();

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError("This browser cannot record audio. Choose a recording instead.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      const startedAt = Date.now();

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        if (tickerRef.current !== null) {
          window.clearInterval(tickerRef.current);
          tickerRef.current = null;
        }
        setPhase("recorded");

        if (chunks.length === 0) {
          setError("The take came back empty. Record it again.");
          return;
        }

        const recorded = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        const format = RECORDING_FORMATS[baseType(recorded.type)];
        if (!format) {
          // Safari records MP4, which the voice service does not take. Say so
          // now: uploading it would only come back refused.
          setError(
            "This browser records in a format the voice service cannot import. Choose a recording instead, or record in Chrome or Edge.",
          );
          return;
        }

        const run = Math.min(MAX_TAKE_MS, Date.now() - startedAt);
        setElapsed(run);
        adopt({
          // Re-typed without the codec parameter, so the upload states exactly
          // one container.
          blob: recorded.slice(0, recorded.size, format.mime),
          filename: `take.${format.extension}`,
          durationMs: run,
        });
      };

      recorder.start();
      setPhase("recording");
      setElapsed(0);

      tickerRef.current = window.setInterval(() => {
        const run = Date.now() - startedAt;
        if (run >= MAX_TAKE_MS) {
          setElapsed(MAX_TAKE_MS);
          if (recorder.state === "recording") recorder.stop();
          return;
        }
        setElapsed(run);
      }, 100);
    } catch (cause) {
      const blocked = cause instanceof Error && cause.name === "NotAllowedError";
      setError(
        blocked
          ? "Microphone access was blocked. Allow it in the browser, then record again."
          : "The microphone could not be opened. Check your input device, or choose a recording.",
      );
      setPhase("idle");
      release();
    }
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  };

  const chooseFile = (file: File | null | undefined) => {
    if (!file) return;
    release();
    setPhase("recorded");

    if (file.size > MAX_CLIP_BYTES) {
      setError(
        `${file.name} is ${megabytes(file.size)}. The voice service takes recordings up to 16 MB.`,
      );
      return;
    }
    if (file.size === 0) {
      setError(`${file.name} is empty. Choose another recording.`);
      return;
    }

    // The service reads the container from the file, so an extension it cannot
    // take is named here, before the upload.
    if (!/(\.flac|\.mp3|\.mpeg|\.mpga|\.oga|\.ogg|\.wav|\.webm)$/i.test(file.name)) {
      setError(
        `${file.name} is not a format the voice service imports. Use FLAC, MP3, OGG, WAV or WebM.`,
      );
      return;
    }

    adopt({ blob: file, filename: file.name });
  };

  const stopNow = () => {
    release();
    setPhase("idle");
    setElapsed(0);
  };

  const submit = async () => {
    if (!take || !name.trim() || !consent || saving) return;

    setSaving(true);
    setError(null);

    const form = new FormData();
    form.append(
      "clip",
      new File([take.blob], take.filename, { type: take.blob.type }),
      take.filename,
    );
    form.append("name", name.trim());
    form.append("language", language);
    // The optional labels travel only when they are set: an empty tagline sent
    // anyway would still be stored as a caption nobody wrote.
    if (tagline.trim()) form.append("tagline", tagline.trim());
    if (accent) form.append("accent", accent);

    try {
      const response = await fetch("/api/voices", { method: "POST", body: form });
      const payload = (await response.json().catch(() => null)) as
        | { voice?: VoiceSample; error?: { message?: string } }
        | null;

      if (!response.ok || !payload?.voice) {
        throw new Error(
          payload?.error?.message ??
            `The voice could not be imported (the server answered ${response.status}).`,
        );
      }

      release();
      onSaved(payload.voice);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The voice could not be imported. Try again.",
      );
      setSaving(false);
    }
  };

  const readSeconds = Math.max(
    1,
    Math.round(PASSAGES[passage].split(/\s+/).length / 2.5),
  );

  return (
    <Modal
      open
      onClose={onClose}
      title="Import a voice"
      description="Record ten seconds of clear speech or choose a recording, name the voice, then confirm you have the rights to use it."
      footer={
        step === 0 ? (
          <>
            <button
              type="button"
              onClick={onClose}
              className={buttonVariants({ variant: "outline" })}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => setStep(1)}
              disabled={!take}
              className={buttonVariants({})}
            >
              Continue
            </button>
          </>
        ) : step === 1 ? (
          <>
            <button
              type="button"
              onClick={() => {
                stopNow();
                setStep(0);
              }}
              className={buttonVariants({ variant: "outline" })}
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={!name.trim()}
              className={buttonVariants({})}
            >
              Continue
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setStep(1)}
              disabled={saving}
              className={buttonVariants({ variant: "outline" })}
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => void submit()}
              disabled={!consent || saving || !take}
              className={buttonVariants({})}
            >
              {saving ? "Importing…" : "Import voice"}
            </button>
          </>
        )
      }
    >
      <ol className="flex items-center gap-2 text-[11px] font-medium">
        {STEP_LABELS.map((label, index) => (
          <li
            key={label}
            aria-current={step === index ? "step" : undefined}
            className={cn(
              "flex items-center gap-1.5",
              step === index
                ? "text-ink"
                : index < step
                  ? "text-cobalt-deep"
                  : "text-ink-soft/70",
            )}
          >
            <span
              className={cn(
                "grid size-5 place-items-center rounded-full border text-[10px]",
                step === index
                  ? "border-cobalt bg-cobalt text-white"
                  : index < step
                    ? "border-cobalt/40 bg-cobalt-tint text-cobalt-deep"
                    : "border-line bg-surface",
              )}
            >
              {index + 1}
            </span>
            {label}
            {index < STEP_LABELS.length - 1 ? (
              <span aria-hidden className="text-ink-soft/40">
                ·
              </span>
            ) : null}
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <div className="space-y-3">
          <Field
            label="Language"
            htmlFor="import-language"
            hint="Record in the language the voice will speak on calls. A clone does not carry an accent across languages."
          >
            <SelectInput
              id="import-language"
              value={language}
              onChange={(event) => {
                setLanguage(event.target.value);
                // Accents are per language: keeping one chosen here would
                // submit a pairing the service has already ruled out.
                setAccent("");
              }}
            >
              {VOICE_LANGUAGES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.label}
                </option>
              ))}
            </SelectInput>
          </Field>

          <div className="rounded-lg border border-line bg-mist-soft p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-ink">Read this aloud</p>
              <button
                type="button"
                onClick={() =>
                  setPassage((index) => (index + 1) % PASSAGES.length)
                }
                disabled={phase === "recording"}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-medium text-ink-soft transition-colors hover:bg-surface hover:text-ink disabled:opacity-50"
              >
                <Shuffle aria-hidden className="size-3" />
                Shuffle
              </button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink">
              {PASSAGES[passage]}
            </p>
            <p className="mt-1.5 text-[11px] text-ink-soft">
              About {readSeconds} seconds. Speak clearly, in a quiet room, with
              no music. Ten seconds is the limit.
            </p>
          </div>

          {phase === "recording" ? (
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-destructive">
                  <Mic aria-hidden className="size-3.5" />
                  Recording
                </span>
                <span className="tabular-nums text-ink-soft">
                  {seconds(elapsed)} / {seconds(MAX_TAKE_MS)}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-mist">
                <div
                  aria-hidden
                  className="h-full bg-destructive transition-[width] duration-100"
                  style={{ width: `${(elapsed / MAX_TAKE_MS) * 100}%` }}
                />
              </div>
              <button
                type="button"
                onClick={stopRecording}
                className={buttonVariants({
                  variant: "outline",
                  className: "mt-3 w-full",
                })}
              >
                <Square aria-hidden />
                Stop recording
              </button>
            </div>
          ) : takeUrl && take ? (
            <div className="space-y-2">
              <audio
                src={takeUrl}
                controls
                aria-label="The recording that will be imported"
                className="w-full"
              />
              <p className="text-[11px] text-ink-soft">{takeLabel(take)}</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <RotateCcw aria-hidden />
                  Record again
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <FileAudio aria-hidden />
                  Choose another file
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void startRecording()}
                className={buttonVariants({ className: "w-full" })}
              >
                <Mic aria-hidden />
                Start recording
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className={buttonVariants({
                  variant: "outline",
                  className: "w-full",
                })}
              >
                <FileAudio aria-hidden />
                Choose a recording
              </button>
              <p className="text-center text-[11px] text-ink-soft">
                FLAC, MP3, OGG, WAV or WebM, up to 16 MB.
              </p>
            </div>
          )}

          <input
            ref={fileRef}
            type="file"
            accept=".flac,.mp3,.mpeg,.mpga,.oga,.ogg,.wav,.webm,audio/*"
            className="hidden"
            onChange={(event) => {
              chooseFile(event.target.files?.[0]);
              // Clear the value, so choosing the same file again still fires.
              event.target.value = "";
            }}
          />

          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}

      {step === 1 ? (
        <div className="space-y-3">
          <Field
            label="Name this voice"
            htmlFor="import-name"
            hint="A specific name beats a default label: Course narrator v2 is easier to find than My voice."
          >
            <TextInput
              id="import-name"
              value={name}
              maxLength={40}
              placeholder="e.g. Priya - course narrator"
              onChange={(event) => setName(event.target.value)}
            />
          </Field>

          <Field
            label="Tone (optional)"
            htmlFor="import-tagline"
            hint="A few words about the voice, up to 32 characters. The library prints this under the name, and its first word becomes the voice's Mood."
          >
            <TextInput
              id="import-tagline"
              value={tagline}
              maxLength={32}
              placeholder="e.g. Calm and unhurried"
              onChange={(event) => setTagline(event.target.value)}
            />
          </Field>

          {accents.length ? (
            <Field
              label="Accent (optional)"
              htmlFor="import-accent"
              hint="Where the speaker's accent is from. The voice service needs it before this voice can be recorded in another accent later."
            >
              <SelectInput
                id="import-accent"
                value={accent}
                onChange={(event) => setAccent(event.target.value)}
              >
                <option value="">Not stated</option>
                {accents.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </SelectInput>
            </Field>
          ) : null}

          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-lg border border-line bg-surface p-3 text-xs">
            <dt className="text-ink-soft">Language</dt>
            <dd className="text-ink">
              {VOICE_LANGUAGES.find((item) => item.code === language)?.label ??
                language}
            </dd>
            <dt className="text-ink-soft">Recording</dt>
            <dd className="text-ink">{take ? takeLabel(take) : "None yet"}</dd>
            {accent ? (
              <>
                <dt className="text-ink-soft">Accent</dt>
                <dd className="text-ink">
                  {accents.find((item) => item.id === accent)?.name ?? accent}
                </dd>
              </>
            ) : null}
            {tagline.trim() ? (
              <>
                <dt className="text-ink-soft">Tone</dt>
                <dd className="text-ink">{tagline.trim()}</dd>
              </>
            ) : null}
            <dt className="text-ink-soft">Listed in</dt>
            <dd className="text-ink">This workspace only</dd>
          </dl>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-3">
          <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-line bg-cream/60 p-3 text-xs leading-relaxed text-ink">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              className="mt-0.5 size-3.5 rounded border-line accent-cobalt"
            />
            <span>
              I have the rights to clone this voice, and I consent to it being
              used as an AI voice on this workspace.
            </span>
          </label>

          <p className="text-[11px] leading-relaxed text-ink-soft">
            The recording is sent to the voice service once and cloned into this
            workspace, where it is billed as a premium voice and can be given to
            any employee. It is never published to the public library.
          </p>

          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}
