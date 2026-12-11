import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

function resolveGeminiApiKey(): string {
  if (process.env.GEMINI_API_KEY?.trim()) {
    return process.env.GEMINI_API_KEY.trim();
  }
  for (const [key, value] of Object.entries(process.env)) {
    if (key.toLowerCase() === "gemini_api_key" && value?.trim()) {
      return value.trim();
    }
  }
  return "";
}

const configuredGeminiKey = resolveGeminiApiKey();

// Dedicated module-scope TTS client (speechMetadata and speechConfig require v1beta).
const ttsAi = new GoogleGenAI({
  apiKey: configuredGeminiKey,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

type SupportedLang = "en-IN" | "hi-IN" | "te-IN";

type CachedIntro = {
  audioBase64: string;
  mimeType: "audio/wav";
  text: string;
};

const VOICE_NAME = "Aoede";
const CACHE_VERSION = "v2-aoede-studio";
const CACHE_DIR = path.join(os.tmpdir(), "aotms-voice-cache");

const INTRO_SCRIPTS: Record<
  SupportedLang,
  { expressiveText: string; liteText: string; displayText: string; style: string }
> = {
  "en-IN": {
    expressiveText:
      "Hi there! Welcome to A-O-T-M-S Global. <breath> I'm your AI voice receptionist—handling your inbound and outbound calls around the clock, booking appointments, syncing with your CRM, and warmly connecting callers to your team whenever needed.",
    liteText:
      "Hi there! Welcome to A-O-T-M-S Global. I'm your AI voice receptionist—handling your inbound and outbound calls around the clock, booking appointments, syncing with your CRM, and warmly connecting callers to your team whenever needed.",
    displayText:
      "Hi there! Welcome to AOTMS Global. I'm your AI voice receptionist—handling 24/7 calls, appointments, CRM sync, and warm human handover.",
    style:
      "Warm, relaxed, crystal-clear human front-desk specialist speaking naturally with a welcoming smile, unhurried conversational cadence, and close studio condenser microphone clarity",
  },
  "hi-IN": {
    expressiveText:
      "नमस्ते! A-O-T-M-S ग्लोबल में आपका स्वागत है। <breath> मैं आपकी AI वॉइस रिसेप्शनिस्ट हूँ—जो चौबीसों घंटे आपकी कॉल्स संभालती है, अपॉइंटमेंट बुक करती है, CRM से सिंक करती है, और ज़रूरत पड़ने पर आपकी टीम से तुरंत जोड़ती है।",
    liteText:
      "नमस्ते! A-O-T-M-S ग्लोबल में आपका स्वागत है। मैं आपकी AI वॉइस रिसेप्शनिस्ट हूँ—जो चौबीसों घंटे आपकी कॉल्स संभालती है, अपॉइंटमेंट बुक करती है, CRM से सिंक करती है, और ज़रूरत पड़ने पर आपकी टीम से तुरंत जोड़ती है।",
    displayText:
      "नमस्ते! AOTMS ग्लोबल में स्वागत है। मैं 24/7 इनबाउंड और आउटबाउंड कॉल्स, अपॉइंटमेंट बुकिंग, CRM सिंक और मानव टीम हैंडओवर संभालती हूँ।",
    style:
      "Warm, natural, crystal-clear Hindi-speaking concierge talking smoothly and conversationally with relaxed pacing and clean studio microphone presence",
  },
  "te-IN": {
    expressiveText:
      "నమస్కారం! A-O-T-M-S గ్లోబల్‌కు స్వాగతం. <breath> నేను మీ AI వాయిస్ రిసెప్షనిస్ట్‌ను—రోజంతా మీ కాల్స్‌ను నిర్వహిస్తాను, అపాయింట్‌మెంట్లు బుక్ చేస్తాను, CRM తో సింక్ చేస్తాను, మరియు అవసరమైనప్పుడు మీ టీమ్‌కు కనెక్ట్ చేస్తాను.",
    liteText:
      "నమస్కారం! A-O-T-M-S గ్లోబల్‌కు స్వాగతం. నేను మీ AI వాయిస్ రిసెప్షనిస్ట్‌ను—రోజంతా మీ కాల్స్‌ను నిర్వహిస్తాను, అపాయింట్‌మెంట్లు బుక్ చేస్తాను, CRM తో సింక్ చేస్తాను, మరియు అవసరమైనప్పుడు మీ టీమ్‌కు కనెక్ట్ చేస్తాను.",
    displayText:
      "నమస్కారం! AOTMS గ్లోబల్‌కు స్వాగతం. 24/7 ఇన్‌బౌండ్ & అవుట్‌బౌండ్ కాల్స్, అపాయింట్‌మెంట్ బుకింగ్, CRM సింక్ మరియు హ్యూమన్ హ్యాండోవర్ నేను నిర్వహిస్తాను.",
    style:
      "Warm, friendly, crystal-clear Telugu-speaking front-desk receptionist speaking naturally with smooth intonation and clean studio microphone clarity",
  },
};

const introAudioCache = new Map<SupportedLang, CachedIntro>();

function parseLanguage(value: unknown): SupportedLang {
  if (value === "hi-IN" || value === "te-IN") return value;
  return "en-IN";
}

function getDiskCachePath(lang: SupportedLang): string {
  return path.join(CACHE_DIR, `${CACHE_VERSION}-${lang}.json`);
}

function readCachedIntro(lang: SupportedLang): CachedIntro | null {
  const mem = introAudioCache.get(lang);
  if (mem) return mem;
  try {
    const filePath = getDiskCachePath(lang);
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as CachedIntro;
    if (parsed?.audioBase64 && parsed.mimeType === "audio/wav" && parsed.text) {
      introAudioCache.set(lang, parsed);
      return parsed;
    }
  } catch {
    // Ignore unreadable cache file
  }
  return null;
}

function writeCachedIntro(lang: SupportedLang, payload: CachedIntro) {
  introAudioCache.set(lang, payload);
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(getDiskCachePath(lang), JSON.stringify(payload), "utf8");
  } catch {
    // Non-fatal if temp disk is read-only
  }
}

async function synthesizeWithModel(
  model: "gemini-3.8-flash-tts" | "gemini-3.8-flash-lite-tts",
  text: string,
  style: string,
): Promise<string> {
  const response = await ttsAi.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [
          {
            text,
            speechMetadata: { style },
          },
        ],
      },
    ],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: VOICE_NAME },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error("Voice synthesis returned an empty audio payload.");
  }
  return base64Audio;
}

export async function POST(request: Request) {
  let body: { language?: unknown } = {};
  try {
    body = (await request.json()) as { language?: unknown };
  } catch {
    body = {};
  }

  const lang = parseLanguage(body.language);
  const cached = readCachedIntro(lang);
  if (cached) {
    return NextResponse.json(cached);
  }

  if (!configuredGeminiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY is not configured on the server." },
      { status: 503 },
    );
  }

  const script = INTRO_SCRIPTS[lang];

  try {
    let base64Audio: string;
    try {
      // Prefer flagship expressive model first for natural breath & human cadence
      base64Audio = await synthesizeWithModel(
        "gemini-3.8-flash-tts",
        script.expressiveText,
        script.style,
      );
    } catch (primaryErr) {
      const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      const isQuota = msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED");
      if (!isQuota) {
        // Retry once with high-throughput lite TTS on non-quota transient errors too
        base64Audio = await synthesizeWithModel(
          "gemini-3.8-flash-lite-tts",
          script.liteText,
          script.style,
        );
      } else {
        base64Audio = await synthesizeWithModel(
          "gemini-3.8-flash-lite-tts",
          script.liteText,
          script.style,
        );
      }
    }

    const payload: CachedIntro = {
      audioBase64: base64Audio,
      mimeType: "audio/wav",
      text: script.displayText,
    };
    writeCachedIntro(lang, payload);

    return NextResponse.json(payload);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to synthesize welcome intro audio.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
