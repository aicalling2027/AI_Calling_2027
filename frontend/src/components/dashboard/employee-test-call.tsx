"use client";

import * as React from "react";
import { Loader2, Mic, MicOff, Phone, PhoneOff, Send, Sparkles } from "lucide-react";

import { VoicePoweredOrb } from "@/components/ui/voice-powered-orb";
import { Badge } from "@/components/ui/badge";
import { type Agent } from "@/content/workspace";
import { cn } from "@/lib/utils";

type Stage = "idle" | "greeting" | "live" | "ended";

type Turn = { who: "Agent" | "Customer"; text: string; simulated?: boolean };

/** The backend turn payload, as the proxy returns it. */
type TurnReply = {
  reply: string;
  language: string;
  simulated: boolean;
  transcript: string | null;
  audio_base64: string | null;
  audio_mime: string;
};

// A recorded line is downsized to 16 kHz mono PCM before it leaves the browser:
// that is WAV the speech service always accepts, at a size one JSON body holds.
const TARGET_RATE = 16_000;
const SPEECH_RMS = 0.035;
const SILENCE_MS = 900;
const NO_SPEECH_MS = 8_000;
const MAX_SPEECH_MS = 20_000;

type Capture = {
  stream: MediaStream;
  ctx: AudioContext;
  analyser: AnalyserNode;
  processor: ScriptProcessorNode;
};

type AudioContextCtor = new () => AudioContext;

async function openCapture(): Promise<Capture> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
  });
  try {
    const scoped = window as typeof window & { webkitAudioContext?: AudioContextCtor };
    const Ctor: AudioContextCtor | undefined = window.AudioContext ?? scoped.webkitAudioContext;
    if (!Ctor) throw new Error("This browser has no audio engine.");
    const ctx = new Ctor();
    if (ctx.state === "suspended") await ctx.resume();

    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);

    const processor = ctx.createScriptProcessor(4096, 1, 1);
    const silent = ctx.createGain();
    silent.gain.value = 0;
    source.connect(processor);
    processor.connect(silent);
    silent.connect(ctx.destination);

    return { stream, ctx, analyser, processor };
  } catch (error) {
    stream.getTracks().forEach((track) => track.stop());
    throw error;
  }
}

function closeCapture(capture: Capture | null) {
  if (!capture) return;
  capture.processor.disconnect();
  capture.analyser.disconnect();
  capture.stream.getTracks().forEach((track) => track.stop());
  if (capture.ctx.state !== "closed") void capture.ctx.close();
}

/** 32-bit float samples at any rate -> base64 16-bit PCM WAV at 16 kHz. */
function encodeWavBase64(samples: Float32Array, sourceRate: number): string {
  const ratio = sourceRate / TARGET_RATE;
  const length = Math.max(1, Math.floor(samples.length / ratio));
  const pcm = new Int16Array(length);
  for (let index = 0; index < length; index += 1) {
    const from = Math.floor(index * ratio);
    const to = Math.min(samples.length, Math.floor((index + 1) * ratio));
    let sum = 0;
    for (let cursor = from; cursor < to; cursor += 1) sum += samples[cursor];
    const value = to > from ? sum / (to - from) : 0;
    pcm[index] = Math.max(-1, Math.min(1, value)) * 0x7fff;
  }

  const buffer = new ArrayBuffer(44 + pcm.length * 2);
  const view = new DataView(buffer);
  const write = (offset: number, text: string) => {
    for (let index = 0; index < text.length; index += 1) {
      view.setUint8(offset + index, text.charCodeAt(index));
    }
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + pcm.length * 2, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, TARGET_RATE, true);
  view.setUint32(28, TARGET_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, pcm.length * 2, true);
  new Int16Array(buffer, 44).set(pcm);

  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * An in-place test call. The microphone is recorded and transcribed by the
 * backend, so the caller can speak any language; the employee greets in
 * English first, then answers in whatever language it was spoken to. Nothing
 * dials and no credits are used.
 */
export function EmployeeTestCall({ agent }: { agent: Agent }) {
  const [stage, setStage] = React.useState<Stage>("idle");
  const [status, setStatus] = React.useState("Ready");
  const [turns, setTurns] = React.useState<Turn[]>([]);
  const [draft, setDraft] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [muted, setMuted] = React.useState(false);

  const sessionRef = React.useRef(0);
  const captureRef = React.useRef<Capture | null>(null);
  const cancelRecordRef = React.useRef<(() => void) | null>(null);
  const pausedRef = React.useRef(false);
  const mutedRef = React.useRef(false);
  const speakingRef = React.useRef(false);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [turns]);

  const stopAudio = React.useCallback(() => {
    const audio = audioRef.current;
    audioRef.current = null;
    if (audio) {
      audio.pause();
      audio.src = "";
    }
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
  }, []);

  React.useEffect(() => {
    return () => {
      sessionRef.current += 1;
      cancelRecordRef.current?.();
      stopAudio();
      closeCapture(captureRef.current);
      captureRef.current = null;
    };
  }, [stopAudio]);

  const ensureCapture = React.useCallback(async (): Promise<Capture> => {
    if (captureRef.current) return captureRef.current;
    const capture = await openCapture();
    captureRef.current = capture;
    return capture;
  }, []);

  /** Speak a reply: the backend's own audio when it exists, browser TTS otherwise. */
  const speakReply = (payload: TurnReply) =>
    new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };

      if (payload.audio_base64) {
        const audio = new Audio(`data:${payload.audio_mime};base64,${payload.audio_base64}`);
        audioRef.current = audio;
        const cap = setTimeout(finish, 30_000);
        const settle = () => {
          clearTimeout(cap);
          finish();
        };
        audio.onended = settle;
        audio.onerror = settle;
        void audio.play().catch(settle);
        return;
      }

      if (typeof window === "undefined" || !window.speechSynthesis || !payload.reply.trim()) {
        finish();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(payload.reply);
      utterance.lang = payload.language || "en-IN";
      const match = window.speechSynthesis
        .getVoices()
        .find((voice) => voice.lang?.toLowerCase() === utterance.lang.toLowerCase());
      if (match) utterance.voice = match;
      const cap = setTimeout(finish, Math.min(20_000, 1500 + payload.reply.length * 90));
      utterance.onend = () => {
        clearTimeout(cap);
        finish();
      };
      utterance.onerror = () => {
        clearTimeout(cap);
        finish();
      };
      window.speechSynthesis.speak(utterance);
    });

  const fetchTurn = async (input: {
    audio_base64?: string;
    message?: string;
    greeting?: boolean;
  }): Promise<TurnReply> => {
    const response = await fetch(`/api/employees/${agent.id}/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const payload = (await response.json().catch(() => null)) as
      | (Partial<TurnReply> & { error?: { message?: string } })
      | null;
    if (!response.ok) {
      throw new Error(payload?.error?.message ?? `The backend returned ${response.status}.`);
    }
    if (!payload?.reply?.trim()) {
      throw new Error("The employee could not answer that one. Try again.");
    }
    return {
      reply: payload.reply.trim(),
      language: payload.language ?? "en-IN",
      simulated: payload.simulated ?? false,
      transcript: payload.transcript ?? null,
      audio_base64: payload.audio_base64 ?? null,
      audio_mime: payload.audio_mime ?? "audio/wav",
    };
  };

  /** One record window: the spoken line as base64 WAV, or null when none came. */
  const recordUtterance = (capture: Capture, session: number): Promise<string | null> =>
    new Promise((resolve) => {
      const rate = capture.ctx.sampleRate;
      const startedAt = performance.now();
      const frames: { data: Float32Array; start: number }[] = [];
      let cursor = 0;
      let speechStart: number | null = null;
      let lastLoud = 0;
      let timer: ReturnType<typeof setTimeout> | null = null;
      let settled = false;

      const stop = (result: string | null) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        capture.processor.onaudioprocess = null;
        cancelRecordRef.current = null;
        resolve(result);
      };

      capture.processor.onaudioprocess = (event) => {
        const segment = new Float32Array(event.inputBuffer.getChannelData(0));
        frames.push({ data: segment, start: cursor });
        cursor += segment.length;
        // 20 s of pre-roll is plenty; drop the oldest audio beyond it.
        const floor = cursor - rate * 20;
        while (frames.length > 1 && frames[0].start + frames[0].data.length < floor) {
          frames.shift();
        }
      };

      const finishSpeech = () => {
        if (speechStart === null) return stop(null);
        const from = Math.max(0, Math.floor(((speechStart - startedAt) / 1000) * rate));
        const to = Math.min(cursor, Math.ceil(((lastLoud + 150 - startedAt) / 1000) * rate));
        if (to - from < rate * 0.25) return stop(null);

        const merged = new Float32Array(to - from);
        for (const frame of frames) {
          const begin = Math.max(from, frame.start);
          const end = Math.min(to, frame.start + frame.data.length);
          if (end > begin) {
            merged.set(frame.data.subarray(begin - frame.start, end - frame.start), begin - from);
          }
        }
        stop(encodeWavBase64(merged, rate));
      };

      const tick = () => {
        if (settled) return;
        if (sessionRef.current !== session) return stop(null);

        const levels = new Uint8Array(capture.analyser.fftSize);
        capture.analyser.getByteTimeDomainData(levels);
        let sum = 0;
        for (let index = 0; index < levels.length; index += 1) {
          const value = (levels[index] - 128) / 128;
          sum += value * value;
        }
        const rms = Math.sqrt(sum / levels.length);
        const now = performance.now();

        if (rms > SPEECH_RMS) {
          if (speechStart === null) speechStart = now - 300;
          else setStatus("Hearing you…");
          lastLoud = now;
        }

        if (speechStart !== null && now - lastLoud > SILENCE_MS) return finishSpeech();
        if (speechStart === null && now - startedAt > NO_SPEECH_MS) return stop(null);
        if (speechStart !== null && now - speechStart > MAX_SPEECH_MS) return finishSpeech();
        timer = setTimeout(tick, 100);
      };

      cancelRecordRef.current = () => stop(null);
      timer = setTimeout(tick, 150);
    });

  /** Send one customer line; adds both sides of the exchange to the transcript. */
  const respond = async (
    input: { audio_base64?: string; message?: string },
    session: number,
  ): Promise<boolean> => {
    setStatus("Thinking…");
    try {
      const payload = await fetchTurn(input);
      if (sessionRef.current !== session) return false;
      setTurns((current) => [
        ...current,
        ...(payload.transcript ? [{ who: "Customer" as const, text: payload.transcript }] : []),
        { who: "Agent" as const, text: payload.reply, simulated: payload.simulated },
      ]);
      setStatus("Speaking…");
      speakingRef.current = true;
      await speakReply(payload);
      return true;
    } catch (caught) {
      if (sessionRef.current === session) setError(messageOf(caught));
      return false;
    } finally {
      speakingRef.current = false;
    }
  };

  /** Re-arms listening: one record window, then a reply, then another window. */
  const arm = async (session: number) => {
    if (pausedRef.current || mutedRef.current || sessionRef.current !== session) return;

    let capture: Capture;
    try {
      capture = await ensureCapture();
    } catch {
      pausedRef.current = true;
      setError("Microphone blocked. Allow it in the browser, or type your reply below.");
      setStatus("Waiting for a typed reply…");
      return;
    }
    if (sessionRef.current !== session) return;

    setStatus("Listening…");
    const audio = await recordUtterance(capture, session);
    if (sessionRef.current !== session || pausedRef.current) return;

    if (!audio) {
      setStatus("Listening…");
      void arm(session);
      return;
    }

    const answered = await respond({ audio_base64: audio }, session);
    if (sessionRef.current !== session || pausedRef.current || mutedRef.current) return;
    if (!answered) {
      // A failed turn ends hands-free listening; the type box stays open so a
      // recurring failure does not spin on the same request.
      pausedRef.current = true;
      setStatus("Waiting for a typed reply…");
      return;
    }
    setStatus("Listening…");
    void arm(session);
  };

  /** Stop or resume the microphone mid-call (background noise, echo, a break). */
  const toggleMute = () => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);

    if (next) {
      cancelRecordRef.current?.();
      closeCapture(captureRef.current);
      captureRef.current = null;
      setStatus("Muted. Tap the microphone to resume listening.");
      return;
    }
    if (speakingRef.current) return;
    if (stage === "live") {
      pausedRef.current = false;
      setStatus("Listening…");
      void arm(sessionRef.current);
    }
  };

  const start = () => {
    const session = sessionRef.current + 1;
    sessionRef.current = session;
    pausedRef.current = false;
    mutedRef.current = false;
    setMuted(false);
    cancelRecordRef.current?.();
    stopAudio();
    setError(null);
    setDraft("");
    setTurns([]);
    setStage("greeting");
    setStatus("Starting the call…");

    void (async () => {
      try {
        await ensureCapture();
      } catch {
        if (sessionRef.current !== session) return;
        pausedRef.current = true;
        setError("Microphone blocked. Allow it in the browser, or type your reply below.");
      }

      if (sessionRef.current !== session) return;
      try {
        // The employee always opens in English; later turns mirror the caller.
        const opener = await fetchTurn({ greeting: true });
        if (sessionRef.current !== session) return;
        setTurns([{ who: "Agent", text: opener.reply, simulated: opener.simulated }]);
        setStage("live");
        setStatus("Speaking…");
        speakingRef.current = true;
        await speakReply(opener);
        if (sessionRef.current !== session) return;
        if (pausedRef.current) {
          setStatus("Waiting for a typed reply…");
          return;
        }
        if (mutedRef.current) {
          setStatus("Muted. Tap the microphone to resume listening.");
          return;
        }
        void arm(session);
      } catch (caught) {
        if (sessionRef.current !== session) return;
        setError(messageOf(caught));
        setStage("live");
        if (pausedRef.current) setStatus("Waiting for a typed reply…");
        else if (mutedRef.current) setStatus("Muted. Tap the microphone to resume listening.");
        else {
          setStatus("Listening…");
          void arm(session);
        }
      } finally {
        speakingRef.current = false;
      }
    })();
  };

  const end = () => {
    sessionRef.current += 1;
    pausedRef.current = false;
    mutedRef.current = false;
    setMuted(false);
    cancelRecordRef.current?.();
    stopAudio();
    closeCapture(captureRef.current);
    captureRef.current = null;
    setStage("ended");
    setStatus("Call ended");
  };

  const send = async (text: string) => {
    const clean = text.trim();
    if (!clean) return;

    const session = sessionRef.current;
    pausedRef.current = true;
    cancelRecordRef.current?.();
    setDraft("");
    setError(null);
    setTurns((current) => [...current, { who: "Customer", text: clean }]);

    const answered = await respond({ message: clean }, session);
    if (sessionRef.current !== session) return;
    pausedRef.current = false;
    if (!answered) {
      setStatus("Waiting for a typed reply…");
      return;
    }
    if (mutedRef.current) {
      setStatus("Muted. Tap the microphone to resume listening.");
      return;
    }
    if (captureRef.current === null) {
      setStatus("Waiting for a typed reply…");
      return;
    }
    setStatus("Listening…");
    void arm(session);
  };

  React.useEffect(() => {
    // A different employee means a different call; leave nothing running.
    end();
    setTurns([]);
    setError(null);
    setStatus("Ready");
    setStage("idle");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent.id]);

  const active = stage === "greeting" || stage === "live";

  return (
    <div className="space-y-3">
      <div className="relative h-44 overflow-hidden rounded-xl bg-[#070912]">
        <VoicePoweredOrb
          enableVoiceControl={active && !muted}
          hue={208}
          voiceSensitivity={1.4}
          className="absolute inset-0"
        />
        <div className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-center gap-2 text-[10px] font-medium text-white/70">
          <span
            aria-hidden
            className={cn(
              "size-1.5 rounded-full",
              stage === "live"
                ? "animate-pulse bg-[#5df2a6]"
                : stage === "greeting"
                  ? "animate-pulse bg-[#ffd166]"
                  : "bg-white/30",
            )}
          />
          {status}
        </div>
      </div>

      {stage === "idle" || stage === "ended" ? (
        <button
          type="button"
          onClick={start}
          className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-cobalt px-4 text-sm font-semibold text-white transition-colors hover:bg-cobalt-deep"
        >
          <Phone className="size-4" />
          {stage === "ended" ? "Run another test call" : "Run a test call"}
        </button>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={end}
            className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg bg-destructive/10 px-4 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/15"
          >
            <PhoneOff className="size-4" />
            End test call
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? "Unmute microphone" : "Mute microphone"}
            aria-pressed={muted}
            title={muted ? "Unmute microphone" : "Mute microphone"}
            className={cn(
              "inline-flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors",
              muted
                ? "bg-destructive/10 text-destructive hover:bg-destructive/15"
                : "bg-mist text-ink-soft hover:text-ink",
            )}
          >
            {muted ? <MicOff className="size-4" /> : <Mic className="size-4" />}
          </button>
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-ink-soft">
        Speak in any language — the orb follows your voice, and the reply comes
        back in the language you used. Nothing is dialled; no credits are used.
      </p>

      {error ? (
        <p role="alert" className="rounded-lg bg-destructive/10 px-2.5 py-2 text-[11px] text-destructive">
          {error}
        </p>
      ) : null}

      {turns.length > 0 ? (
        <div
          ref={scrollRef}
          className="max-h-60 space-y-2 overflow-y-auto rounded-lg bg-mist-soft/60 p-2.5"
          aria-live="polite"
          aria-label="Test call conversation"
        >
          {turns.map((turn, index) => (
            <div
              key={`${turn.who}-${index}`}
              className={cn(
                "flex max-w-[92%] flex-col gap-0.5",
                turn.who === "Customer" ? "ml-auto items-end" : "items-start",
              )}
            >
              <span className="text-[9px] font-semibold uppercase tracking-wide text-ink-soft">
                {turn.who === "Agent" ? agent.name || "Agent" : "You"}
              </span>
              <p
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-xs leading-relaxed",
                  turn.who === "Customer" ? "bg-cobalt text-white" : "bg-surface text-ink ring-1 ring-line",
                )}
              >
                {turn.text}
              </p>
              {turn.simulated ? (
                <Badge variant="outline" className="text-[9px]">
                  offline reply
                </Badge>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {active ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void send(draft);
          }}
          className="flex items-center gap-1.5"
        >
          <label className="sr-only" htmlFor={`test-call-input-${agent.id}`}>
            Type as the customer
          </label>
          <input
            id={`test-call-input-${agent.id}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Or type as the customer…"
            className="h-8 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 text-xs text-ink outline-none focus-visible:border-cobalt focus-visible:ring-3 focus-visible:ring-cobalt/15"
          />
          <button
            type="submit"
            disabled={!draft.trim() || status === "Thinking…"}
            aria-label="Send message"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-cobalt text-white transition-colors hover:bg-cobalt-deep disabled:opacity-40"
          >
            {status === "Thinking…" ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Send className="size-3.5" />
            )}
          </button>
        </form>
      ) : (
        <p className="flex items-center gap-1.5 text-[11px] text-ink-soft">
          <Mic className="size-3" aria-hidden />
          <Sparkles className="size-3 text-cobalt" aria-hidden />
          Test mode · free
        </p>
      )}
    </div>
  );
}
