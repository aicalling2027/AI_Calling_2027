"use client";

import * as React from "react";
import Image from "next/image";
import {
  ArrowRight,
  Languages,
  Mic,
  PhoneCall,
  PhoneOff,
  Play,
  Square,
  UserRoundCheck,
  Volume2,
  type LucideIcon,
} from "lucide-react";

import { Container } from "@/components/layout/container";
import { useMarketingModals } from "@/components/modals/marketing-modals";
import { VoiceOrb, type VoiceOrbState } from "@/components/sections/voice-orb";
import { hero } from "@/content/home";
import { cn } from "@/lib/utils";

type LanguageKey = "en-IN" | "hi-IN" | "te-IN";
type EnvironmentKey = "corporate" | "hospital" | "hotel" | "real-estate";

type TranscriptLine = {
  id: string;
  speaker: "ai" | "caller";
  text: string;
};

const LANGUAGES: { key: LanguageKey; label: string; voiceId: string }[] = [
  { key: "en-IN", label: "English", voiceId: "kavya_en_concierge" },
  { key: "hi-IN", label: "हिन्दी", voiceId: "ananya_hi_warm" },
  { key: "te-IN", label: "తెలుగు", voiceId: "ananya_hi_warm" },
];

const ENVIRONMENTS: {
  key: EnvironmentKey;
  label: string;
  image: string;
  alt: string;
  deskName: string;
}[] = [
  {
    key: "corporate",
    label: "Corporate",
    image: "/images/corporate_reception_desk_1796796436325.jpg",
    alt: "Minimal modern sunlit corporate office reception desk.",
    deskName: "Corporate Reception",
  },
  {
    key: "hospital",
    label: "Hospital",
    image: "/images/hospital_reception_desk_1796796436483.jpg",
    alt: "Warm daylight private clinic and hospital reception lobby.",
    deskName: "Patient Front Desk",
  },
  {
    key: "hotel",
    label: "Hotel",
    image: "/images/hotel_reception_desk_1796796436014.jpg",
    alt: "Upscale sunlit boutique hotel concierge reception desk.",
    deskName: "Concierge Desk",
  },
  {
    key: "real-estate",
    label: "Real Estate",
    image: "/images/realestate_reception_desk_1796796436911.jpg",
    alt: "Bright modern architectural real estate gallery reception desk.",
    deskName: "Property Desk",
  },
];

const PREVIEW_DIALOGUES: Record<
  LanguageKey,
  Record<
    EnvironmentKey,
    { aiGreeting: string; callerSample: string; aiReply: string }
  >
> = {
  "en-IN": {
    corporate: {
      aiGreeting:
        "Hi! Welcome to AOTMS Global. I handle your inbound and outbound calls 24/7, qualify leads, book appointments, and connect warm to your team.",
      callerSample: "I want to book a product demo for our 12-person sales team.",
      aiReply:
        "Done — I have booked a slot for tomorrow at 11:00 AM and sent the invite on WhatsApp.",
    },
    hospital: {
      aiGreeting:
        "Good morning! You have reached the Patient Desk. Would you like to book or reschedule a consultation?",
      callerSample: "Please book an orthopedic slot for Friday morning.",
      aiReply:
        "Confirmed for Friday at 10:30 AM with Dr. Rao. Your token is sent via SMS and WhatsApp.",
    },
    hotel: {
      aiGreeting:
        "Welcome to Grand Meridian Concierge. How may I assist with your suite reservation or airport pickup?",
      callerSample: "Checking room availability for two nights starting Thursday.",
      aiReply:
        "Deluxe Courtyard Suites are open from Thursday. Shall I confirm check-in at 2:00 PM?",
    },
    "real-estate": {
      aiGreeting:
        "Hello from Skyline Residences! Calling to book a weekend site visit or request floor plans?",
      callerSample: "Interested in 3 BHK corner units and Sunday site visit slots.",
      aiReply:
        "Great choice! I reserved Sunday at 4:00 PM with our advisor and shared the brochure.",
    },
  },
  "hi-IN": {
    corporate: {
      aiGreeting:
        "नमस्ते! AOTMS कॉर्पोरेट डेस्क में आपका स्वागत है। क्या आप डेमो बुक करना या सेल्स टीम से जुड़ना चाहेंगे?",
      callerSample: "हम अपनी 12 लोगों की टीम के लिए लाइव डेमो बुक करना चाहते हैं।",
      aiReply:
        "जी बिल्कुल — कल सुबह 11 बजे का स्लॉट कन्फर्म हो गया है और WhatsApp पर लिंक भेज दिया गया है।",
    },
    hospital: {
      aiGreeting:
        "नमस्ते! पेशेंट हेल्प डेस्क से बोल रही हूँ। क्या आप अपॉइंटमेंट बुक या रीशेड्यूल करना चाहते हैं?",
      callerSample: "शुक्रवार सुबह ऑर्थोपेडिक अपॉइंटमेंट बुक कर दीजिए।",
      aiReply:
        "शुक्रवार सुबह 10:30 बजे का स्लॉट कन्फर्म हो गया है। टोकन नंबर आपके फोन पर भेज दिया गया है।",
    },
    hotel: {
      aiGreeting:
        "नमस्ते! होटल कंसीयर्ज डेस्क में स्वागत है। बुकिंग या एयरपोर्ट पिकअप के लिए बताएं।",
      callerSample: "गुरुवार से दो रातों के लिए डीलक्स रूम उपलब्ध है क्या?",
      aiReply:
        "जी हाँ, गुरुवार दोपहर 2 बजे चेक-इन के लिए डीलक्स सुइट उपलब्ध है। क्या मैं कन्फर्म कर दूँ?",
    },
    "real-estate": {
      aiGreeting:
        "नमस्ते! स्काईलाइन रेजिडेंस से बोल रही हूँ। क्या आप साइट विजिट या 3 BHK फ्लोर प्लान चाहते हैं?",
      callerSample: "मुझे रविवार को 3 BHK फ्लैट की साइट विजिट देखनी है।",
      aiReply:
        "रविवार शाम 4 बजे आपकी विजिट बुक हो गई है और ब्रोशर WhatsApp पर भेज दिया गया है।",
    },
  },
  "te-IN": {
    corporate: {
      aiGreeting:
        "నమస్కారం! AOTMS కార్పొరేట్ డెస్క్‌కు స్వాగతం. డెమో షెడ్యూల్ చేయాలా లేదా సేల్స్‌తో కనెక్ట్ చేయాలా?",
      callerSample: "మా సేల్స్ టీమ్ కోసం రేపు లైవ్ డెమో బుక్ చేయాలనుకుంటున్నాము.",
      aiReply:
        "తప్పకుండా — రేపు ఉదయం 11 గంటలకు డెమో కన్ఫర్మ్ అయింది. WhatsApp‌లో వివరాలను పంపాను.",
    },
    hospital: {
      aiGreeting:
        "నమస్కారం! పేషెంట్ కేర్ డెస్క్ నుండి మాట్లాడుతున్నాను. అపాయింట్‌మెంట్ బుక్ చేయాలా?",
      callerSample: "శుక్రవారం ఉదయం డాక్టర్ కన్సల్టేషన్ స్లాట్ కావాలి.",
      aiReply:
        "శుక్రవారం ఉదయం 10:30 గంటలకు స్లాట్ కన్ఫర్మ్ అయింది. మీ టోకెన్ నంబర్ మెసేజ్ ద్వారా పంపబడింది.",
    },
    hotel: {
      aiGreeting:
        "నమస్కారం! హోటల్ కన్సీర్జ్ డెస్క్‌కు స్వాగతం. రూమ్ బుకింగ్ లేదా పికప్ కోసం సహాయం చేయమంటారా?",
      callerSample: "గురువారం నుండి రెండు రాత్రులకు డీలక్స్ రూమ్ ఉందా?",
      aiReply:
        "అవును, గురువారం మధ్యాహ్నం 2 గంటలకు డీలక్స్ సూట్ అందుబాటులో ఉంది. కన్ఫర్మ్ చేయమంటారా?",
    },
    "real-estate": {
      aiGreeting:
        "నమస్కారం! స్కైలైన్ రెసిడెన్సెస్ నుండి మాట్లాడుతున్నాను. సైట్ విజిట్ లేదా ఫ్లోర్ ప్లాన్ కావాలా?",
      callerSample: "ఆదివారం 3 BHK ఫ్లాట్ సైట్ విజిట్ బుక్ చేయాలనుకుంటున్నాను.",
      aiReply:
        "ఆదివారం సాయంత్రం 4 గంటలకు సైట్ విజిట్ బుక్ అయింది మరియు బ్రోచర్ WhatsApp‌లో పంపాను.",
    },
  },
};

const TRUST_ICONS: LucideIcon[] = [Languages, PhoneCall, UserRoundCheck];

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return window.btoa(binary);
}

function downsampleTo16k(input: Float32Array, inputSampleRate: number): Float32Array {
  if (inputSampleRate === 16000) return input;
  const ratio = inputSampleRate / 16000;
  const outputLength = Math.max(1, Math.floor(input.length / ratio));
  const result = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(idx + 1, input.length - 1)] ?? s0;
    result[i] = s0 + (s1 - s0) * frac;
  }
  return result;
}

function floatToInt16Base64(floatSamples: Float32Array): string {
  const pcm = new Int16Array(floatSamples.length);
  for (let i = 0; i < floatSamples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, floatSamples[i]));
    pcm[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return arrayBufferToBase64(pcm.buffer);
}

type IntroAudioPayload = {
  audioBase64: string;
  mimeType: string;
  text: string;
};

type OutputAudioGraph = {
  ctx: AudioContext;
  analyser: AnalyserNode;
  highpass: BiquadFilterNode;
  presenceEq: BiquadFilterNode;
  airShelf: BiquadFilterNode;
  limiter: DynamicsCompressorNode;
};

export function Hero() {
  const { openModal } = useMarketingModals();

  const [language, setLanguage] = React.useState<LanguageKey>("en-IN");
  const [environment, setEnvironment] = React.useState<EnvironmentKey>("corporate");
  const [orbState, setOrbState] = React.useState<VoiceOrbState>("idle");
  const [orbLevel, setOrbLevel] = React.useState(0);
  const [callActive, setCallActive] = React.useState(false);
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
  const [showUnmutePrompt, setShowUnmutePrompt] = React.useState(false);
  const [voiceError, setVoiceError] = React.useState<string | null>(null);
  const [transcript, setTranscript] = React.useState<TranscriptLine[]>([]);

  // Smooth parallax coordinates
  const heroRef = React.useRef<HTMLElement>(null);
  const [bgOffset, setBgOffset] = React.useState({ x: 0, y: 0 });
  const [cardTilt, setCardTilt] = React.useState({ rx: 0, ry: 0 });

  // Refs accessed inside live audio/WebSocket callbacks (prevents stale closures)
  const outputGraphRef = React.useRef<OutputAudioGraph | null>(null);
  const activeSourcesRef = React.useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextPlayTimeRef = React.useRef(0);
  const aiSpeakingUntilRef = React.useRef(0);
  const isNewAiTurnRef = React.useRef(true);
  const suppressAiAudioRef = React.useRef(false);

  const inputAudioCtxRef = React.useRef<AudioContext | null>(null);
  const micStreamRef = React.useRef<MediaStream | null>(null);
  const micSourceRef = React.useRef<MediaStreamAudioSourceNode | null>(null);
  const workletNodeRef = React.useRef<AudioWorkletNode | null>(null);
  const processorRef = React.useRef<ScriptProcessorNode | null>(null);
  const zeroGainRef = React.useRef<GainNode | null>(null);
  const fallbackIntroAudioRef = React.useRef<HTMLAudioElement | null>(null);
  const lastVoiceActivityTsRef = React.useRef(0);
  const wsRef = React.useRef<WebSocket | null>(null);

  const levelRafRef = React.useRef<number>(0);
  const callActiveRef = React.useRef(false);
  const orbStateRef = React.useRef<VoiceOrbState>("idle");
  const introPlayedRef = React.useRef(false);
  const introCancelledRef = React.useRef(false);
  const pendingIntroRef = React.useRef(false);
  const audioUnlockedRef = React.useRef(false);
  const languageRef = React.useRef<LanguageKey>(language);
  const prefetchedIntrosRef = React.useRef<Map<LanguageKey, IntroAudioPayload>>(new Map());
  const inFlightIntrosRef = React.useRef<Map<LanguageKey, Promise<IntroAudioPayload>>>(
    new Map(),
  );
  const activeTurnIdsRef = React.useRef<{ caller: string | null; ai: string | null }>({
    caller: null,
    ai: null,
  });

  React.useEffect(() => {
    languageRef.current = language;
  }, [language]);

  React.useEffect(() => {
    callActiveRef.current = callActive;
  }, [callActive]);

  React.useEffect(() => {
    orbStateRef.current = orbState;
  }, [orbState]);

  const activeLanguageLabel =
    LANGUAGES.find((item) => item.key === language)?.label ?? "English";
  const activeDialogue = PREVIEW_DIALOGUES[language][environment];

  const displayedTranscript: TranscriptLine[] = callActive
    ? transcript
    : [
        {
          id: `preview-${language}-${environment}`,
          speaker: "ai",
          text: activeDialogue.aiGreeting,
        },
      ];
  const displayedSeconds = callActive ? elapsedSeconds : 0;

  const statusLabel =
    orbState === "connecting"
      ? "Connecting Voice AI..."
      : orbState === "listening"
        ? "Listening to you..."
        : orbState === "speaking"
          ? "Speaking..."
          : "AI Receptionist: Active";

  // Strict active-only timer: stays 00:00 while idle, counts +1s ONLY during live chat
  React.useEffect(() => {
    if (!callActive) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [callActive]);

  const getOrCreateOutputGraph = React.useCallback((): OutputAudioGraph | null => {
    if (outputGraphRef.current) return outputGraphRef.current;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;

    // Use native hardware sample rate (typically 48kHz) so Web Audio handles clean interpolation
    const ctx = new Ctx();

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;

    // Studio vocal clarity chain: remove sub-rumble, boost articulation & airy naturalness
    const highpass = ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 75;
    highpass.Q.value = 0.7;

    const presenceEq = ctx.createBiquadFilter();
    presenceEq.type = "peaking";
    presenceEq.frequency.value = 3400;
    presenceEq.Q.value = 0.85;
    presenceEq.gain.value = 1.8;

    const airShelf = ctx.createBiquadFilter();
    airShelf.type = "highshelf";
    airShelf.frequency.value = 8200;
    airShelf.gain.value = 1.5;

    // Gentle transparent peak limiter preserves natural breathing and vocal dynamics
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -4;
    limiter.knee.value = 12;
    limiter.ratio.value = 2.0;
    limiter.attack.value = 0.008;
    limiter.release.value = 0.12;

    analyser.connect(highpass);
    highpass.connect(presenceEq);
    presenceEq.connect(airShelf);
    airShelf.connect(limiter);
    limiter.connect(ctx.destination);

    const graph: OutputAudioGraph = {
      ctx,
      analyser,
      highpass,
      presenceEq,
      airShelf,
      limiter,
    };
    outputGraphRef.current = graph;
    return graph;
  }, []);

  const stopOutputMonitor = React.useCallback(() => {
    if (levelRafRef.current) {
      cancelAnimationFrame(levelRafRef.current);
      levelRafRef.current = 0;
    }
  }, []);

  const startOutputLevelMonitor = React.useCallback(
    (analyser: AnalyserNode) => {
      stopOutputMonitor();
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (orbStateRef.current !== "speaking") {
          levelRafRef.current = 0;
          return;
        }
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / Math.max(1, data.length) / 255;
        setOrbLevel(Math.min(1, avg * 2.4));
        levelRafRef.current = requestAnimationFrame(tick);
      };
      levelRafRef.current = requestAnimationFrame(tick);
    },
    [stopOutputMonitor],
  );

  const stopOutputBuffers = React.useCallback(() => {
    stopOutputMonitor();
    if (fallbackIntroAudioRef.current) {
      try {
        fallbackIntroAudioRef.current.pause();
        fallbackIntroAudioRef.current.src = "";
      } catch {
        // ignore
      }
      fallbackIntroAudioRef.current = null;
    }
    activeSourcesRef.current.forEach((node) => {
      try {
        node.onended = null;
        node.stop();
        node.disconnect();
      } catch {
        // ignore stopped buffer error
      }
    });
    activeSourcesRef.current.clear();
    nextPlayTimeRef.current = 0;
    aiSpeakingUntilRef.current = 0;
    isNewAiTurnRef.current = true;
  }, [stopOutputMonitor]);

  const teardownLiveSession = React.useCallback(() => {
    stopOutputBuffers();

    if (workletNodeRef.current) {
      workletNodeRef.current.port.onmessage = null;
      try {
        workletNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      workletNodeRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (micSourceRef.current) {
      try {
        micSourceRef.current.disconnect();
      } catch {
        // ignore
      }
      micSourceRef.current = null;
    }
    if (zeroGainRef.current) {
      try {
        zeroGainRef.current.disconnect();
      } catch {
        // ignore
      }
      zeroGainRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    if (inputAudioCtxRef.current) {
      void inputAudioCtxRef.current.close().catch(() => {});
      inputAudioCtxRef.current = null;
    }
    if (wsRef.current) {
      const socket = wsRef.current;
      wsRef.current = null;
      socket.onopen = null;
      socket.onmessage = null;
      socket.onerror = null;
      socket.onclose = null;
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close();
      }
    }
    activeTurnIdsRef.current = { caller: null, ai: null };
  }, [stopOutputBuffers]);

  // Prefetch /api/voice/intro with deduplication and 1 automatic retry on transient error
  const fetchIntroAudio = React.useCallback(
    async (lang: LanguageKey): Promise<IntroAudioPayload> => {
      const cached = prefetchedIntrosRef.current.get(lang);
      if (cached) return cached;

      const existing = inFlightIntrosRef.current.get(lang);
      if (existing) return existing;

      const task = (async () => {
        let lastErr: Error | null = null;
        for (let attempt = 0; attempt < 2; attempt++) {
          let skipRetry = false;
          try {
            const res = await fetch("/api/voice/intro", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
              },
              body: JSON.stringify({ language: lang }),
              cache: "no-store",
            });

            const contentType = res.headers.get("content-type") ?? "";
            const rawText = await res.text();
            let parsed: Record<string, unknown> | null = null;
            if (rawText.trim().startsWith("{")) {
              try {
                parsed = JSON.parse(rawText) as Record<string, unknown>;
              } catch {
                parsed = null;
              }
            }

            if (!res.ok) {
              if (res.status === 503) skipRetry = true;
              const errMsg =
                parsed && typeof parsed.error === "string"
                  ? parsed.error
                  : `Voice intro failed (${res.status})`;
              throw new Error(errMsg);
            }

            if (!contentType.includes("application/json") || !parsed) {
              throw new Error(
                "Voice service is still initializing. Please refresh the preview and try again.",
              );
            }

            const payload = parsed as unknown as IntroAudioPayload;
            if (!payload.audioBase64) throw new Error("Empty voice intro payload");
            prefetchedIntrosRef.current.set(lang, payload);
            return payload;
          } catch (err) {
            lastErr = err instanceof Error ? err : new Error("Voice intro unavailable");
            if (attempt === 0 && !skipRetry) {
              await new Promise((r) => window.setTimeout(r, 450));
              continue;
            }
            break;
          }
        }
        throw lastErr ?? new Error("Voice intro unavailable");
      })().finally(() => {
        inFlightIntrosRef.current.delete(lang);
      });

      inFlightIntrosRef.current.set(lang, task);
      return task;
    },
    [],
  );

  // Prefetch right after mount & whenever selected language changes
  React.useEffect(() => {
    void fetchIntroAudio(language).catch(() => {});
  }, [fetchIntroAudio, language]);

  // Decode and play WAV intro through AnalyserNode -> Lowpass -> Compressor -> Destination
  const playIntroGreeting = React.useCallback(
    async (lang: LanguageKey, fromAutoTimer = false) => {
      if (callActiveRef.current) return false;
      stopOutputBuffers();
      suppressAiAudioRef.current = false;
      setVoiceError(null);

      try {
        const payload = await fetchIntroAudio(lang);
        if (callActiveRef.current) return false;

        // Before the first user gesture on the page, avoid calling AudioContext() / resume()
        // so Chrome doesn't emit autoplay policy console warnings.
        if (fromAutoTimer && !audioUnlockedRef.current && !outputGraphRef.current) {
          const el = new Audio(`data:${payload.mimeType};base64,${payload.audioBase64}`);
          el.preload = "auto";
          fallbackIntroAudioRef.current = el;
          el.onended = () => {
            if (fallbackIntroAudioRef.current === el) {
              fallbackIntroAudioRef.current = null;
            }
            if (!callActiveRef.current) {
              setOrbState("idle");
              setOrbLevel(0);
            }
          };
          try {
            await el.play();
            pendingIntroRef.current = false;
            setShowUnmutePrompt(false);
            setOrbState("speaking");
            setOrbLevel(0.45);
            return true;
          } catch {
            fallbackIntroAudioRef.current = null;
            pendingIntroRef.current = true;
            setShowUnmutePrompt(true);
            setOrbState("idle");
            return false;
          }
        }

        const graph = getOrCreateOutputGraph();
        if (!graph) return false;

        if (graph.ctx.state === "suspended") {
          await Promise.race([
            graph.ctx.resume().catch(() => {}),
            new Promise((resolve) => window.setTimeout(resolve, 150)),
          ]);
        }
        if ((graph.ctx.state as AudioContextState) !== "running") {
          pendingIntroRef.current = true;
          setShowUnmutePrompt(true);
          setOrbState("idle");
          return false;
        }

        const wavBytes = base64ToUint8Array(payload.audioBase64);
        const wavCopy = new Uint8Array(wavBytes.byteLength);
        wavCopy.set(wavBytes);
        const audioBuffer = await graph.ctx.decodeAudioData(wavCopy.buffer);

        const source = graph.ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(graph.analyser);

        activeSourcesRef.current.add(source);
        const startAt = graph.ctx.currentTime + 0.02;
        aiSpeakingUntilRef.current = startAt + audioBuffer.duration;

        pendingIntroRef.current = false;
        setShowUnmutePrompt(false);
        setOrbState("speaking");
        startOutputLevelMonitor(graph.analyser);

        source.onended = () => {
          activeSourcesRef.current.delete(source);
          if (activeSourcesRef.current.size === 0 && !callActiveRef.current) {
            stopOutputMonitor();
            aiSpeakingUntilRef.current = 0;
            setOrbState("idle");
            setOrbLevel(0);
          }
        };

        source.start(startAt);
        return true;
      } catch (err) {
        const isNotAllowed =
          (err instanceof Error && err.name === "NotAllowedError") ||
          (typeof err === "object" &&
            err !== null &&
            "name" in err &&
            (err as { name?: string }).name === "NotAllowedError");

        if (fromAutoTimer && isNotAllowed) {
          pendingIntroRef.current = true;
          setShowUnmutePrompt(true);
          setOrbState("idle");
          return false;
        }

        if (err instanceof Error) {
          setVoiceError(err.message);
        }
        setShowUnmutePrompt(false);
        setOrbState("idle");
        setOrbLevel(0);
        return false;
      }
    },
    [
      fetchIntroAudio,
      getOrCreateOutputGraph,
      startOutputLevelMonitor,
      stopOutputBuffers,
      stopOutputMonitor,
    ],
  );

  // Schedule 24kHz raw PCM live chunks with 120ms jitter lead & 3ms turn fade-in
  const scheduleLivePcmChunk = React.useCallback(
    (base64Pcm: string) => {
      if (suppressAiAudioRef.current) return;
      const graph = getOrCreateOutputGraph();
      if (!graph) return;

      if (graph.ctx.state === "suspended") {
        void graph.ctx.resume().catch(() => {});
      }

      const bytes = base64ToUint8Array(base64Pcm);
      if (bytes.byteLength < 2) return;

      const sampleCount = Math.floor(bytes.byteLength / 2);
      const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
      const floatSamples = new Float32Array(sampleCount);
      for (let i = 0; i < sampleCount; i++) {
        floatSamples[i] = view.getInt16(i * 2, true) / 32768;
      }

      const now = graph.ctx.currentTime;
      const hasBufferedPlayback = nextPlayTimeRef.current > now + 0.005;
      const startTime = hasBufferedPlayback ? nextPlayTimeRef.current : now + 0.1;

      // Apply smooth raised-cosine fade-in only on turn starts or buffer recovery (no clicks, no seam attenuation)
      if (isNewAiTurnRef.current || !hasBufferedPlayback) {
        const fadeLen = Math.min(72, floatSamples.length);
        for (let i = 0; i < fadeLen; i++) {
          const weight = 0.5 * (1 - Math.cos((Math.PI * i) / fadeLen));
          floatSamples[i] *= weight;
        }
        isNewAiTurnRef.current = false;
      }

      const audioBuffer = graph.ctx.createBuffer(1, sampleCount, 24000);
      audioBuffer.copyToChannel(floatSamples, 0);

      const source = graph.ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(graph.analyser);

      nextPlayTimeRef.current = startTime + audioBuffer.duration;
      aiSpeakingUntilRef.current = Math.max(
        aiSpeakingUntilRef.current,
        nextPlayTimeRef.current,
      );

      activeSourcesRef.current.add(source);
      if (orbStateRef.current !== "speaking") {
        setOrbState("speaking");
        startOutputLevelMonitor(graph.analyser);
      }

      source.onended = () => {
        activeSourcesRef.current.delete(source);
        if (activeSourcesRef.current.size === 0 && callActiveRef.current) {
          stopOutputMonitor();
          setOrbState("listening");
          setOrbLevel(0);
        }
      };

      source.start(startTime);
    },
    [getOrCreateOutputGraph, startOutputLevelMonitor, stopOutputMonitor],
  );

  const appendLiveTranscript = React.useCallback(
    (speaker: "caller" | "ai", chunkText: string) => {
      const cleaned = chunkText;
      if (!cleaned) return;

      const otherSpeaker = speaker === "caller" ? "ai" : "caller";
      activeTurnIdsRef.current[otherSpeaker] = null;

      setTranscript((prev) => {
        const currentTurnId = activeTurnIdsRef.current[speaker];
        if (currentTurnId) {
          return prev.map((line) =>
            line.id === currentTurnId ? { ...line, text: line.text + cleaned } : line,
          );
        }
        const id = `${speaker}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        activeTurnIdsRef.current[speaker] = id;
        return [...prev, { id, speaker, text: cleaned.trimStart() }];
      });
    },
    [],
  );

  // Unlock browser AudioContext on first valid user activation (click/keydown) and auto-play pending intro
  React.useEffect(() => {
    const handleFirstGesture = (event: Event) => {
      audioUnlockedRef.current = true;
      const graph = getOrCreateOutputGraph();
      if (graph?.ctx.state === "suspended") {
        void graph.ctx.resume().catch(() => {});
      }

      if (!pendingIntroRef.current || introCancelledRef.current || callActiveRef.current) {
        return;
      }

      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('[data-voice-action="true"]')) {
        pendingIntroRef.current = false;
        return;
      }

      pendingIntroRef.current = false;
      setShowUnmutePrompt(false);
      void playIntroGreeting(languageRef.current, false);
    };

    window.addEventListener("click", handleFirstGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener("keydown", handleFirstGesture, {
      capture: true,
      passive: true,
    });
    return () => {
      window.removeEventListener("click", handleFirstGesture, {
        capture: true,
      });
      window.removeEventListener("keydown", handleFirstGesture, {
        capture: true,
      });
    };
  }, [getOrCreateOutputGraph, playIntroGreeting]);

  // 5-second automatic welcome greeting on page load
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      if (introPlayedRef.current || introCancelledRef.current || callActiveRef.current) {
        return;
      }
      introPlayedRef.current = true;
      void playIntroGreeting(languageRef.current, true);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [playIntroGreeting]);

  React.useEffect(() => {
    return () => {
      teardownLiveSession();
      if (outputGraphRef.current) {
        void outputGraphRef.current.ctx.close().catch(() => {});
        outputGraphRef.current = null;
      }
    };
  }, [teardownLiveSession]);

  const handleStartVoiceChat = async () => {
    introCancelledRef.current = true;
    pendingIntroRef.current = false;
    setShowUnmutePrompt(false);
    setVoiceError(null);

    if (callActive) {
      callActiveRef.current = false;
      teardownLiveSession();
      setCallActive(false);
      setElapsedSeconds(0);
      setOrbState("idle");
      setOrbLevel(0);
      setTranscript([]);
      return;
    }

    // Clear previous chat history and start timer at 00:00
    teardownLiveSession();
    callActiveRef.current = true;
    suppressAiAudioRef.current = false;
    isNewAiTurnRef.current = true;
    setTranscript([]);
    setElapsedSeconds(0);
    setCallActive(true);
    setOrbState("connecting");

    // Ensure both output & input AudioContexts are created/resumed within this user gesture
    const outputGraph = getOrCreateOutputGraph();
    if (outputGraph?.ctx.state === "suspended") {
      void outputGraph.ctx.resume().catch(() => {});
    }

    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const inputCtx = Ctx ? new Ctx() : null;
    if (inputCtx) {
      inputAudioCtxRef.current = inputCtx;
      if (inputCtx.state === "suspended") {
        void inputCtx.resume().catch(() => {});
      }
    }

    // 1) Request hardware-processed microphone
    let stream: MediaStream;
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone capture is unavailable in this browser.");
      }
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;
    } catch (err) {
      if (inputCtx) {
        void inputCtx.close().catch(() => {});
        inputAudioCtxRef.current = null;
      }
      setVoiceError(
        err instanceof Error ? err.message : "Microphone permission was denied.",
      );
      setCallActive(false);
      setElapsedSeconds(0);
      setOrbState("idle");
      return;
    }

    // 2) Connect WebSocket /live?lang=...
    const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${wsProto}//${window.location.host}/live?lang=${encodeURIComponent(language)}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;
    let wsOpened = false;

    ws.onopen = () => {
      if (wsRef.current !== ws) return;
      wsOpened = true;
      lastVoiceActivityTsRef.current = performance.now();
      setOrbState("listening");
    };

    ws.onmessage = (event) => {
      if (wsRef.current !== ws) return;
      try {
        const msg = JSON.parse(String(event.data)) as {
          type?: string;
          text?: string;
          audio?: string;
          message?: string;
        };

        if (msg.type === "ready") {
          if (orbStateRef.current === "connecting") {
            setOrbState("listening");
          }
          return;
        }

        if (msg.type === "inputTranscript" && msg.text) {
          suppressAiAudioRef.current = false;
          appendLiveTranscript("caller", msg.text);
          return;
        }

        if (msg.type === "outputTranscript" && msg.text) {
          if (!suppressAiAudioRef.current) {
            appendLiveTranscript("ai", msg.text);
          }
          return;
        }

        if (msg.type === "audio" && msg.audio) {
          scheduleLivePcmChunk(msg.audio);
          return;
        }

        if (msg.type === "interrupted") {
          stopOutputBuffers();
          activeTurnIdsRef.current.ai = null;
          setOrbState("listening");
          setOrbLevel(0);
          return;
        }

        if (msg.type === "turnComplete") {
          isNewAiTurnRef.current = true;
          activeTurnIdsRef.current.ai = null;
          if (activeSourcesRef.current.size === 0 && callActiveRef.current) {
            stopOutputMonitor();
            setOrbState("listening");
            setOrbLevel(0);
          }
          return;
        }

        if (msg.type === "error") {
          setVoiceError(msg.message ?? "Live voice connection error.");
          teardownLiveSession();
          setCallActive(false);
          setElapsedSeconds(0);
          setOrbState("idle");
          setOrbLevel(0);
        }
      } catch {
        // Ignore malformed server frame
      }
    };

    ws.onerror = () => {
      if (wsRef.current !== ws) return;
      setVoiceError("Could not connect to live voice server.");
    };

    ws.onclose = () => {
      if (wsRef.current !== ws) return;
      callActiveRef.current = false;
      if (!wsOpened) {
        setVoiceError("Could not connect to live voice server (/live).");
      }
      teardownLiveSession();
      setCallActive(false);
      setElapsedSeconds(0);
      setOrbState("idle");
      setOrbLevel(0);
    };

    // 3) Capture native-rate audio, downsample to 16kHz PCM, echo & noise gate
    try {
      if (!inputCtx) throw new Error("Web Audio is unavailable in this browser.");
      if ((inputCtx.state as AudioContextState) === "suspended") {
        await inputCtx.resume().catch(() => {});
      }
      if (
        !callActiveRef.current ||
        wsRef.current !== ws ||
        (inputCtx.state as AudioContextState) === "closed"
      ) {
        return;
      }

      const source = inputCtx.createMediaStreamSource(stream);
      const zeroGain = inputCtx.createGain();
      zeroGain.gain.value = 0;

      micSourceRef.current = source;
      zeroGainRef.current = zeroGain;

      let wasSendingVoice = false;
      const preRollFrames: string[] = [];
      const silenceTrailing = floatToInt16Base64(new Float32Array(682));

      const processCapturedSamples = (input: Float32Array) => {
        const activeWs = wsRef.current;
        if (!activeWs || activeWs.readyState !== WebSocket.OPEN) return;

        let sumSq = 0;
        for (let i = 0; i < input.length; i++) {
          sumSq += input[i] * input[i];
        }
        const rms = Math.sqrt(sumSq / Math.max(1, input.length));

        const outGraph = outputGraphRef.current;
        const outRunning = outGraph?.ctx.state === "running";
        const outTime = outGraph?.ctx.currentTime ?? 0;
        const aiPlayingEchoWindow =
          activeSourcesRef.current.size > 0 ||
          (outRunning && aiSpeakingUntilRef.current > 0 && outTime < aiSpeakingUntilRef.current + 0.35);

        if (orbStateRef.current === "listening" && !aiPlayingEchoWindow) {
          setOrbLevel(Math.min(1, rms * 28));
        }

        if (aiPlayingEchoWindow) {
          preRollFrames.length = 0;
          return;
        }

        const downsampled = downsampleTo16k(input, inputCtx.sampleRate);
        const pcmBase64 = floatToInt16Base64(downsampled);

        const nowMs = performance.now();
        if (rms > 0.0018) {
          lastVoiceActivityTsRef.current = nowMs;
          suppressAiAudioRef.current = false;
        }

        if (nowMs - lastVoiceActivityTsRef.current >= 2000) {
          if (wasSendingVoice) {
            wasSendingVoice = false;
            // Send clean trailing silence frames so server VAD closes the turn smoothly
            for (let s = 0; s < 3; s++) {
              activeWs.send(JSON.stringify({ type: "audio", audio: silenceTrailing }));
            }
          }
          preRollFrames.push(pcmBase64);
          if (preRollFrames.length > 4) preRollFrames.shift();
          return;
        }

        if (!wasSendingVoice && preRollFrames.length > 0) {
          for (const frame of preRollFrames) {
            activeWs.send(JSON.stringify({ type: "audio", audio: frame }));
          }
          preRollFrames.length = 0;
        }

        wasSendingVoice = true;
        activeWs.send(JSON.stringify({ type: "audio", audio: pcmBase64 }));
      };

      if (typeof AudioWorkletNode !== "undefined" && inputCtx.audioWorklet) {
        await inputCtx.audioWorklet.addModule("/pcm-capture-worklet.js");
        if (
          !callActiveRef.current ||
          wsRef.current !== ws ||
          (inputCtx.state as AudioContextState) === "closed"
        ) {
          return;
        }
        const workletNode = new AudioWorkletNode(inputCtx, "pcm-capture-processor");
        workletNodeRef.current = workletNode;
        workletNode.port.onmessage = (event: MessageEvent<ArrayBuffer>) => {
          processCapturedSamples(new Float32Array(event.data));
        };
        source.connect(workletNode);
        workletNode.connect(zeroGain);
        zeroGain.connect(inputCtx.destination);
      } else {
        const processor = inputCtx.createScriptProcessor(2048, 1, 1);
        processorRef.current = processor;
        processor.onaudioprocess = (audioEvent) => {
          processCapturedSamples(audioEvent.inputBuffer.getChannelData(0));
        };
        source.connect(processor);
        processor.connect(zeroGain);
        zeroGain.connect(inputCtx.destination);
      }
    } catch (err) {
      setVoiceError(
        err instanceof Error ? err.message : "Failed to initialize microphone capture.",
      );
      teardownLiveSession();
      setCallActive(false);
      setElapsedSeconds(0);
      setOrbState("idle");
    }
  };

  const handleStopAi = () => {
    introCancelledRef.current = true;
    pendingIntroRef.current = false;
    suppressAiAudioRef.current = true;
    stopOutputBuffers();
    activeTurnIdsRef.current.ai = null;
    setOrbState(callActive ? "listening" : "idle");
    if (!callActive) setOrbLevel(0);
  };

  const handleReplayIntro = () => {
    introCancelledRef.current = true;
    pendingIntroRef.current = false;
    audioUnlockedRef.current = true;
    setShowUnmutePrompt(false);
    void playIntroGreeting(language, false);
  };

  const handleMouseMove = (event: React.MouseEvent<HTMLElement>) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const rect = heroRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    setBgOffset({ x: nx * -18, y: ny * -12 });
    setCardTilt({ rx: ny * -5, ry: nx * 6 });
  };

  const handleMouseLeave = () => {
    setBgOffset({ x: 0, y: 0 });
    setCardTilt({ rx: 0, ry: 0 });
  };

  return (
    <section
      ref={heroRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative isolate overflow-hidden bg-[#FAF7F2] pt-8 pb-16 sm:pt-12 sm:pb-20 lg:pt-12 lg:pb-24"
    >
      {/* Full-bleed edge-to-edge photorealistic reception desk layer */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div
          className="absolute -inset-6 transition-transform duration-300 ease-out will-change-transform"
          style={{
            transform: `translate3d(${bgOffset.x}px, ${bgOffset.y}px, 0) scale(1.06)`,
          }}
        >
          {ENVIRONMENTS.map((env) => (
            <Image
              key={env.key}
              src={env.image}
              alt={env.alt}
              fill
              priority={env.key === "corporate"}
              sizes="100vw"
              className={cn(
                "object-cover object-center transition-opacity duration-700",
                environment === env.key ? "opacity-100" : "opacity-0",
              )}
            />
          ))}
        </div>

        {/* Left warm cream scrim fading cleanly to crystal-clear reception view on the right */}
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#FAF7F2_0%,rgba(250,247,242,0.92)_34%,rgba(250,247,242,0.52)_52%,rgba(250,247,242,0)_76%)]" />
        {/* Mobile vertical safety scrim */}
        <div className="absolute inset-0 bg-[#FAF7F2]/40 lg:bg-transparent" />
        {/* Clean bottom fade into #FAF7F2 */}
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#FAF7F2] via-[#FAF7F2]/60 to-transparent" />
      </div>

      <Container className="relative z-10">
        <div className="grid items-center gap-10 lg:grid-cols-[0.98fr_1.02fr] lg:gap-10">
          {/* Left column */}
          <div className="min-w-0 max-w-xl">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-[#E0631E]/25 bg-white/95 py-1.5 pr-4 pl-2 shadow-[0_10px_26px_-14px_rgba(224,99,30,0.38)] backdrop-blur-md">
              <span className="rounded-full bg-[#E0631E] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.14em] text-white uppercase">
                NEW
              </span>
              <span className="text-xs font-semibold text-[#141820]">
                {hero.eyebrow}
              </span>
            </div>

            <h1 className="font-heading mt-6 text-[2.3rem] leading-[1.06] font-extrabold tracking-[-0.025em] text-balance sm:text-[3.1rem] lg:text-[3.65rem]">
              <span className="text-[#E0631E]">AI Automatic voice calling,</span>{" "}
              <span className="text-[#141820]">built for your business</span>
            </h1>

            <p className="mt-5 max-w-lg text-base leading-relaxed text-[#525B6C] sm:text-[17px]">
              {hero.subtitle}
            </p>

            {/* Clean inline trust strip matching open spatial layout */}
            <ul className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2.5">
              {hero.trust.map((item, idx) => {
                const Icon = TRUST_ICONS[idx % TRUST_ICONS.length];
                return (
                  <li
                    key={item}
                    className="inline-flex items-center gap-2 text-xs font-semibold whitespace-nowrap text-[#141820]"
                  >
                    <Icon
                      aria-hidden
                      className={cn(
                        "size-4 shrink-0",
                        idx === 1 ? "text-[#E0631E]" : "text-[#1668E3]",
                      )}
                    />
                    <span>{item}</span>
                  </li>
                );
              })}
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                suppressHydrationWarning
                onClick={() => openModal({ type: "start-free" })}
                className="btn-shimmer inline-flex h-12 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-[#1668E3] px-7 text-sm font-semibold whitespace-nowrap text-white shadow-[0_16px_32px_-12px_rgba(22,104,227,0.65)] transition-colors hover:bg-[#0F52BA]"
              >
                Start free
                <ArrowRight className="size-4" aria-hidden />
              </button>

              <a
                href="#pricing"
                className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full border border-[#141820]/12 bg-white/95 px-7 text-sm font-semibold whitespace-nowrap text-[#141820] shadow-[0_12px_28px_-14px_rgba(9,30,66,0.28)] backdrop-blur-md transition-colors hover:border-[#141820]/28 hover:bg-white"
              >
                See pricing
                <ArrowRight className="size-4" aria-hidden />
              </a>
            </div>
          </div>

          {/* Right column: Transparent 3-layer 3D parallax spatial stage floating directly over reception desk */}
          <div
            className="relative mx-auto w-full min-w-0 max-w-[540px] overflow-visible"
            style={{ perspective: "1100px" }}
          >
            <div
              className="relative flex flex-col gap-3 transition-transform duration-300 ease-out"
              style={{
                transformStyle: "preserve-3d",
                transform: `rotateX(${cardTilt.rx}deg) rotateY(${cardTilt.ry}deg)`,
              }}
            >
              {/* Layer 1 (Top): Floating pills directly over background */}
              <div
                className="flex flex-col gap-2.5"
                style={{ transform: "translateZ(24px)" }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/95 px-4 py-2 text-xs font-semibold text-[#141820] shadow-[0_12px_28px_-10px_rgba(9,30,66,0.22)] backdrop-blur-md">
                    <span className="whitespace-nowrap">Customer Care</span>
                    <span aria-hidden className="text-[#525B6C]">
                      •
                    </span>
                    <span className="font-mono font-bold text-[#1668E3] tabular-nums">
                      {formatTimer(displayedSeconds)}
                    </span>
                  </div>

                  {/* Language Switcher Pill */}
                  <div
                    role="group"
                    aria-label="Voice language"
                    className="inline-flex items-center rounded-full border border-white/80 bg-white/95 p-1 shadow-[0_12px_28px_-10px_rgba(9,30,66,0.22)] backdrop-blur-md"
                  >
                    {LANGUAGES.map((item) => {
                      const active = language === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          suppressHydrationWarning
                          data-voice-action="true"
                          onClick={() => {
                            audioUnlockedRef.current = true;
                            setLanguage(item.key);
                            if (introPlayedRef.current && !callActive) {
                              setShowUnmutePrompt(false);
                              void playIntroGreeting(item.key, false);
                            }
                          }}
                          className={cn(
                            "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors",
                            active
                              ? "bg-[#091E42] text-white"
                              : "text-[#525B6C] hover:text-[#141820]",
                          )}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Environment Switcher Pill (frosted dark navy pill matching transparent spatial look) */}
                <div className="flex justify-center">
                  <div
                    role="group"
                    aria-label="Reception environment"
                    className="inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-white/20 bg-[#091E42]/80 p-1 shadow-[0_14px_30px_-12px_rgba(9,30,66,0.55)] backdrop-blur-xl"
                  >
                    {ENVIRONMENTS.map((env) => {
                      const active = environment === env.key;
                      return (
                        <button
                          key={env.key}
                          type="button"
                          suppressHydrationWarning
                          onClick={() => {
                            audioUnlockedRef.current = true;
                            setEnvironment(env.key);
                          }}
                          className={cn(
                            "cursor-pointer rounded-full px-3.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-all",
                            active
                              ? "bg-white text-[#141820] shadow-xs"
                              : "text-white/85 hover:text-white",
                          )}
                        >
                          {env.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Layer 2 (Middle): Translucent 3D glass orb floating directly over reception desk */}
              <div
                className="flex flex-col items-center justify-center py-1"
                style={{ transform: "translateZ(46px)" }}
              >
                <VoiceOrb
                  state={orbState}
                  level={orbLevel}
                  statusLabel={statusLabel}
                  onClick={handleStartVoiceChat}
                />

                {showUnmutePrompt ? (
                  <button
                    type="button"
                    suppressHydrationWarning
                    data-voice-action="true"
                    onClick={handleReplayIntro}
                    className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#E0631E]/35 bg-white/90 px-4 py-1.5 text-xs font-medium text-[#B84A0E] shadow-[0_12px_28px_-10px_rgba(224,99,30,0.35)] backdrop-blur-md transition-all hover:bg-[#FFF4EE]"
                  >
                    <Volume2 className="size-3.5 text-[#E0631E]" aria-hidden />
                    Tap anywhere on page to unmute audio
                  </button>
                ) : null}
              </div>

              {/* Layer 3 (Bottom): Crisp floating white frosted transcript & control card */}
              <div
                className="rounded-2xl border border-white/85 bg-white/94 p-4 shadow-[0_24px_60px_-20px_rgba(9,30,66,0.3)] backdrop-blur-xl sm:p-5"
                style={{ transform: "translateZ(26px)" }}
              >
                <div className="max-h-[110px] min-h-[54px] space-y-2 overflow-y-auto pr-1">
                  {voiceError ? (
                    <p className="rounded-xl bg-[#FFF4EE] px-3 py-1.5 text-xs font-medium text-[#B84A0E]">
                      {voiceError}
                    </p>
                  ) : null}
                  {displayedTranscript.length === 0 ? (
                    <p className="text-xs italic text-[#525B6C]">
                      Listening — speak naturally to AOTMS AI...
                    </p>
                  ) : (
                    displayedTranscript.map((line) => (
                      <div
                        key={line.id}
                        className={cn(
                          "flex items-start gap-2.5 text-[13px] leading-relaxed text-[#141820]",
                          line.speaker === "caller" &&
                            "rounded-xl bg-[#F2ECE1]/75 px-3 py-1.5 text-xs text-[#525B6C]",
                        )}
                      >
                        {line.speaker === "ai" ? (
                          <Volume2
                            aria-hidden
                            className="mt-1 size-4 shrink-0 text-[#1668E3]"
                          />
                        ) : null}
                        <p>
                          {line.speaker === "caller" ? (
                            <span className="mr-1.5 font-mono text-[10px] font-bold text-[#B84A0E] uppercase">
                              Caller:
                            </span>
                          ) : null}
                          “{line.text}”
                        </p>
                      </div>
                    ))
                  )}
                </div>

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#141820]/8 pt-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      suppressHydrationWarning
                      data-voice-action="true"
                      onClick={handleStartVoiceChat}
                      className={cn(
                        "inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold whitespace-nowrap transition-all",
                        callActive
                          ? "bg-[#E0631E] text-white shadow-[0_8px_18px_-6px_rgba(224,99,30,0.65)] hover:bg-[#B84A0E]"
                          : "btn-shimmer bg-[#1668E3] text-white shadow-[0_8px_18px_-6px_rgba(22,104,227,0.6)] hover:bg-[#0F52BA]",
                      )}
                    >
                      {callActive ? (
                        <>
                          <PhoneOff className="size-3.5 shrink-0" aria-hidden />
                          End Voice Chat
                        </>
                      ) : (
                        <>
                          <Mic className="size-3.5 shrink-0" aria-hidden />
                          Talk to AOTMS AI
                        </>
                      )}
                    </button>

                    {orbState === "speaking" ? (
                      <button
                        type="button"
                        suppressHydrationWarning
                        data-voice-action="true"
                        onClick={handleStopAi}
                        className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#E0631E]/30 bg-[#FFF4EE] px-3.5 text-xs font-semibold whitespace-nowrap text-[#B84A0E] transition-colors hover:bg-[#E0631E] hover:text-white"
                      >
                        <Square className="size-3 fill-current" aria-hidden />
                        Stop AI
                      </button>
                    ) : null}

                    <button
                      type="button"
                      suppressHydrationWarning
                      data-voice-action="true"
                      onClick={handleReplayIntro}
                      className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#141820]/10 bg-[#FAF7F2] px-3.5 text-xs font-semibold whitespace-nowrap text-[#141820] transition-colors hover:bg-[#EAE0D0]"
                    >
                      <Play
                        className="size-3 fill-[#E0631E] text-[#E0631E]"
                        aria-hidden
                      />
                      Replay Intro
                    </button>
                  </div>

                  <span className="font-mono text-[11px] font-medium whitespace-nowrap text-[#525B6C]">
                    {activeLanguageLabel} • Speech-to-Speech AI
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
