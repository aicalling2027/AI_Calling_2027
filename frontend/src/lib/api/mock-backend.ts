import { PREVIEW_LINES, type VoiceSample } from "@/content/voices";
import { VOICE_LANGUAGES } from "@/content/voice-catalogue";
import {
  LANGUAGE_CODES,
  seedAgents,
  seedLeads,
  seedNumbers,
} from "@/content/workspace";
import type { EmployeeRecord } from "@/lib/api/employees";
import type { LeadRecord } from "@/lib/api/leads";
import type {
  AvailableNumber,
  InventorySummary,
  PhoneNumberRow,
  TelephonyMarket,
} from "@/lib/api/phone-numbers";

/**
 * True when an external FastAPI backend origin is explicitly configured.
 * When unset (e.g., AI Studio standalone Node preview), Route Handlers use
 * the in-memory store below so every dashboard workflow operates cleanly.
 */
export function isExternalBackendConfigured(): boolean {
  return Boolean((process.env.AOTMS_API_URL ?? "").trim());
}

export class MockApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "MockApiError";
  }
}

const GREETING_LINES: Record<string, [string, string]> = {
  "en-IN": ["Hi", "how are you?"],
  "hi-IN": ["नमस्ते", "आप कैसे हैं?"],
  "bn-IN": ["নমস্কার", "আপনি কেমন আছেন?"],
  "ta-IN": ["வணக்கம்", "நீங்கள் எப்படி இருக்கிறீர்கள்?"],
  "te-IN": ["హాయ్", "ఎలా ఉన్నావు?"],
  "gu-IN": ["નમસ્તે", "તમે કેમ છો?"],
  "kn-IN": ["ನಮಸ್ಕಾರ", "ನೀವು ಹೇಗಿದ್ದೀರಿ?"],
  "ml-IN": ["ഹായ്", "സുഖമാണോ?"],
  "mr-IN": ["नमस्कार", "तुम्ही कसे आहात?"],
  "pa-IN": ["ਸਤ ਸ੍ਰੀ ਅਕਾਲ", "ਤੁਸੀਂ ਕਿਵੇਂ ਹੋ?"],
  "or-IN": ["ନମସ୍କାର", "ଆପଣ କେମିତି ଅଛନ୍ତି?"],
};

type MarketDefinition = TelephonyMarket & {
  provider: string;
  regions: (TelephonyMarket["regions"][number] & { block: string })[];
};

const TELEPHONY_MARKETS: MarketDefinition[] = [
  {
    country_code: "IN",
    country: "India",
    dial_code: "+91",
    provider: "aotms_sip",
    capabilities: ["inbound", "outbound"],
    regions: [
      { region: "Mumbai", block: "22671230", monthly_cost_inr: 499, setup_cost_inr: 0 },
      { region: "Delhi", block: "11456710", monthly_cost_inr: 499, setup_cost_inr: 0 },
      { region: "Bengaluru", block: "80671240", monthly_cost_inr: 549, setup_cost_inr: 0 },
      { region: "Hyderabad", block: "40671250", monthly_cost_inr: 499, setup_cost_inr: 0 },
      { region: "Chennai", block: "44671260", monthly_cost_inr: 499, setup_cost_inr: 0 },
    ],
  },
  {
    country_code: "AE",
    country: "United Arab Emirates",
    dial_code: "+971",
    provider: "aotms_sip",
    capabilities: ["inbound", "outbound"],
    regions: [
      { region: "Dubai", block: "45551230", monthly_cost_inr: 1499, setup_cost_inr: 0 },
      { region: "Abu Dhabi", block: "26781230", monthly_cost_inr: 1499, setup_cost_inr: 0 },
    ],
  },
  {
    country_code: "GB",
    country: "United Kingdom",
    dial_code: "+44",
    provider: "aotms_sip",
    capabilities: ["inbound", "outbound"],
    regions: [
      { region: "London", block: "20718300", monthly_cost_inr: 899, setup_cost_inr: 0 },
      { region: "Manchester", block: "16149600", monthly_cost_inr: 799, setup_cost_inr: 0 },
    ],
  },
];

const SEED_VOICES: VoiceSample[] = [
  {
    id: "ananya_hi_warm",
    name: "Ananya",
    gender: "female",
    personality: "Warm, clear, reassuring",
    use_case: "Inbound support & appointment booking",
    languages: [...VOICE_LANGUAGES],
    native_languages: ["hi-IN", "en-IN"],
    preview_language: "hi-IN",
    sample_text: PREVIEW_LINES["hi-IN"],
    featured: true,
    model: "AOTMS-V 3.6",
    tier: "premium",
  },
  {
    id: "rohan_hi_sales",
    name: "Rohan",
    gender: "male",
    personality: "Confident, brisk, polite",
    use_case: "Policy renewals & outbound follow-ups",
    languages: [...VOICE_LANGUAGES],
    native_languages: ["hi-IN", "mr-IN", "en-IN"],
    preview_language: "hi-IN",
    sample_text: PREVIEW_LINES["hi-IN"],
    featured: true,
    model: "AOTMS-V 3.6",
    tier: "premium",
  },
  {
    id: "kavya_en_concierge",
    name: "Kavya",
    gender: "female",
    personality: "Articulate, calm, welcoming",
    use_case: "SaaS qualification & VIP concierge",
    languages: [...VOICE_LANGUAGES],
    native_languages: ["en-IN", "ta-IN"],
    preview_language: "en-IN",
    sample_text: PREVIEW_LINES["en-IN"],
    featured: true,
    model: "AOTMS-V 3.6",
    tier: "premium",
  },
  {
    id: "arjun_te_desk",
    name: "Arjun",
    gender: "male",
    personality: "Steady, helpful, direct",
    use_case: "Regional customer support",
    languages: [...VOICE_LANGUAGES],
    native_languages: ["te-IN", "en-IN"],
    preview_language: "te-IN",
    sample_text: PREVIEW_LINES["te-IN"],
    featured: false,
    model: "AOTMS-V 3.6",
    tier: "premium",
  },
  {
    id: "divya_ta_clinic",
    name: "Divya",
    gender: "female",
    personality: "Gentle, attentive, clear",
    use_case: "Healthcare & clinic front desk",
    languages: [...VOICE_LANGUAGES],
    native_languages: ["ta-IN", "ml-IN"],
    preview_language: "ta-IN",
    sample_text: PREVIEW_LINES["ta-IN"],
    featured: false,
    model: "AOTMS-V 3.6",
    tier: "premium",
  },
  {
    id: "neha_bn_care",
    name: "Neha",
    gender: "female",
    personality: "Friendly, expressive, natural",
    use_case: "Education & admissions counselling",
    languages: [...VOICE_LANGUAGES],
    native_languages: ["bn-IN", "hi-IN"],
    preview_language: "bn-IN",
    sample_text: PREVIEW_LINES["bn-IN"],
    featured: false,
    model: "AOTMS-V 3.6",
    tier: "premium",
  },
  {
    id: "dev_gu_commerce",
    name: "Dev",
    gender: "male",
    personality: "Upbeat, conversational, sharp",
    use_case: "Order confirmations & COD checks",
    languages: [...VOICE_LANGUAGES],
    native_languages: ["gu-IN", "hi-IN"],
    preview_language: "gu-IN",
    sample_text: PREVIEW_LINES["gu-IN"],
    featured: false,
    model: "AOTMS-V 3.6",
    tier: "premium",
  },
  {
    id: "siddharth_kn_support",
    name: "Siddharth",
    gender: "male",
    personality: "Measured, calm, trustworthy",
    use_case: "Banking & KYC reminders",
    languages: [...VOICE_LANGUAGES],
    native_languages: ["kn-IN", "en-IN"],
    preview_language: "kn-IN",
    sample_text: PREVIEW_LINES["kn-IN"],
    featured: false,
    model: "AOTMS-V 3.6",
    tier: "premium",
  },
  {
    id: "mehak_pa_studio",
    name: "Mehak",
    gender: "female",
    personality: "Warm, energetic, crisp",
    use_case: "Local services & showroom bookings",
    languages: [...VOICE_LANGUAGES],
    native_languages: ["pa-IN", "hi-IN"],
    preview_language: "pa-IN",
    sample_text: PREVIEW_LINES["pa-IN"],
    featured: false,
    model: "AOTMS-V 3.6",
    tier: "premium",
  },
  {
    id: "aditi_mr_desk",
    name: "Aditi",
    gender: "female",
    personality: "Courteous, clear, composed",
    use_case: "Real estate site visit scheduling",
    languages: [...VOICE_LANGUAGES],
    native_languages: ["mr-IN", "hi-IN"],
    preview_language: "mr-IN",
    sample_text: PREVIEW_LINES["mr-IN"],
    featured: false,
    model: "AOTMS-V 3.6",
    tier: "premium",
  },
  {
    id: "subham_or_voice",
    name: "Subham",
    gender: "male",
    personality: "Natural, steady, articulate",
    use_case: "Regional outreach",
    languages: [...VOICE_LANGUAGES],
    native_languages: ["or-IN"],
    preview_language: "or-IN",
    sample_text: PREVIEW_LINES["or-IN"],
    featured: false,
    model: "AOTMS-V 3.6",
    tier: "premium",
  },
  {
    id: "claire_global_std",
    name: "Claire",
    gender: "female",
    personality: "Neutral, studio crisp",
    use_case: "Multilingual standard line",
    languages: [...VOICE_LANGUAGES],
    native_languages: [],
    preview_language: "en-IN",
    sample_text: PREVIEW_LINES["en-IN"],
    featured: false,
    model: "AOTMS-V 3.6",
    tier: "standard",
  },
  {
    id: "marcus_global_std",
    name: "Marcus",
    gender: "male",
    personality: "Even-toned, concise",
    use_case: "Short verification calls",
    languages: [...VOICE_LANGUAGES],
    native_languages: [],
    preview_language: "en-IN",
    sample_text: PREVIEW_LINES["en-IN"],
    featured: false,
    model: "AOTMS-V 3.6",
    tier: "standard",
  },
];

function createWaveSampleBase64(seedText: string): string {
  const sampleRate = 16000;
  const durationSec = 0.45;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16); // PCM
  buffer.writeUInt16LE(1, 20); // Linear PCM
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  let hash = 0;
  for (let i = 0; i < seedText.length; i += 1) {
    hash = (hash * 31 + seedText.charCodeAt(i)) % 300;
  }
  const baseFreq = 340 + (hash % 180);

  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    const freq = i > numSamples / 2 ? baseFreq * 1.25 : baseFreq;
    const envelope = Math.min(1, t * 18) * Math.min(1, (durationSec - t) * 14);
    const sample = Math.sin(2 * Math.PI * freq * t) * 0.16 * envelope;
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }

  return buffer.toString("base64");
}

function defaultVoiceForAgent(agentId: string): string {
  if (agentId === "aarav") return "rohan_hi_sales";
  if (agentId === "meera") return "ananya_hi_warm";
  if (agentId === "kabir") return "kavya_en_concierge";
  return "ananya_hi_warm";
}

function initialEmployees(): EmployeeRecord[] {
  const now = Date.now();
  return seedAgents.map((agent, idx) => {
    const defaultCode = LANGUAGE_CODES[agent.defaultLanguage] ?? "en-IN";
    const status = agent.status.toLowerCase();
    return {
      id: agent.id,
      name: agent.name,
      description: agent.description ?? agent.purpose,
      purpose: agent.purpose,
      business_category: null,
      system_prompt: agent.prompt,
      personality: null,
      conversation_objectives: agent.objectives ?? null,
      interaction_rules: agent.rules ?? null,
      closing_instruction: agent.closingRules ?? null,
      first_message: agent.greeting,
      end_call_message: agent.closingLine ?? null,
      voice: agent.voiceId || defaultVoiceForAgent(agent.id),
      model: agent.modelId === "sarvam-2b" ? "sarvam-2b" : "sarvam-m",
      default_language: defaultCode,
      status,
      total_calls: agent.calls,
      success_rate: agent.successRate,
      last_active_at: new Date(now - (idx + 1) * 180_000).toISOString(),
      created_at: new Date(now - (idx + 10) * 86_400_000).toISOString(),
      languages: agent.languages.map((label) => {
        const code = LANGUAGE_CODES[label] ?? "en-IN";
        return { language_code: code, is_default: code === defaultCode };
      }),
      configuration_version: 1,
      calling: {
        enabled: status === "active",
        state: status === "active" ? "live" : status === "paused" ? "paused" : "not_configured",
        simulated: true,
        connected: status === "active",
        last_checked_at: new Date(now).toISOString(),
        action_required: null,
      },
    };
  });
}

const LEAD_SOURCE_TO_API: Record<string, string> = {
  "Instant leads": "instant",
  "Bulk campaigns": "bulk_campaign",
  "Inbound calls": "inbound",
  "Google Sheets": "google_sheets",
  "Meta lead ads": "meta_lead_ads",
  "Manual upload": "manual_upload",
  "API integration": "api",
};

const LEAD_STATUS_TO_API: Record<string, string> = {
  New: "new",
  Contacted: "contacted",
  Qualified: "qualified",
  Appointment: "converted",
  "Not interested": "not_interested",
};

function initialLeads(): LeadRecord[] {
  const now = Date.now();
  return seedLeads.map((lead, idx) => ({
    id: lead.id,
    source: LEAD_SOURCE_TO_API[lead.source] ?? "manual_upload",
    source_detail: "workspace_seed",
    status: LEAD_STATUS_TO_API[lead.status] ?? "new",
    employee_id: lead.agentId,
    notes: lead.summary,
    last_contacted_at: new Date(now - (idx + 1) * 900_000).toISOString(),
    custom_fields: lead.identity ? { identity: lead.identity } : {},
    contact: {
      id: `contact-${idx + 1}`,
      full_name: lead.name,
      phone: lead.phone,
      email: lead.email || null,
      company: null,
      city: null,
      is_dnc: lead.status === "Not interested",
    },
  }));
}

function initialNumbers(): PhoneNumberRow[] {
  const now = new Date().toISOString();
  return seedNumbers.map((item) => {
    const caps =
      item.mode === "Both"
        ? ["inbound", "outbound"]
        : item.mode === "Inbound"
          ? ["inbound"]
          : ["outbound"];
    const providerCode = item.provider === "Exotel" ? "exotel" : "aotms_sip";
    return {
      id: item.id,
      number: item.number.replace(/\s+/g, ""),
      label: item.label ?? (item.agentId ? `${item.agentId} line` : "Workspace line"),
      country_code: "IN",
      provider: providerCode,
      status: item.status.toLowerCase(),
      employee_id: item.agentId,
      capabilities: caps,
      monthly_cost_inr: 499,
      created_at: now,
      routing: {
        state: item.agentId && item.status === "Active" ? "active" : "unconfigured",
        confirmed: Boolean(item.agentId && item.status === "Active"),
        detail: item.agentId ? "Routed in local demo workspace" : null,
        checked_at: now,
      },
    };
  });
}

type MockState = {
  employees: EmployeeRecord[];
  leads: LeadRecord[];
  numbers: PhoneNumberRow[];
  voices: VoiceSample[];
  seq: number;
};

const globalKey = "__aotmsMockState";

function getState(): MockState {
  const holder = globalThis as Record<string, unknown>;
  if (!holder[globalKey]) {
    holder[globalKey] = {
      employees: initialEmployees(),
      leads: initialLeads(),
      numbers: initialNumbers(),
      voices: [...SEED_VOICES],
      seq: 100,
    } satisfies MockState;
  }
  return holder[globalKey] as MockState;
}

function nextId(prefix: string): string {
  const state = getState();
  state.seq += 1;
  return `${prefix}-${state.seq}`;
}

function digitsOnly(value: string): string {
  return value.replace(/\D+/g, "");
}

function formattedNumber(dialCode: string, subscriber: string): string {
  return `${dialCode} ${subscriber.slice(0, -4)} ${subscriber.slice(-4)}`;
}

function buildAvailableCatalogue(): (AvailableNumber & { _digits: string })[] {
  const shelf: (AvailableNumber & { _digits: string })[] = [];
  for (const market of TELEPHONY_MARKETS) {
    for (const region of market.regions) {
      for (let serial = 1; serial <= 8; serial += 1) {
        const subscriber = `${region.block}${String(serial).padStart(2, "0")}`;
        const number = `${market.dial_code}${subscriber}`;
        shelf.push({
          number,
          formatted: formattedNumber(market.dial_code, subscriber),
          country_code: market.country_code,
          country: market.country,
          dial_code: market.dial_code,
          region: region.region,
          provider: market.provider,
          capabilities: [...market.capabilities],
          monthly_cost_inr: region.monthly_cost_inr,
          setup_cost_inr: region.setup_cost_inr,
          _digits: digitsOnly(number),
        });
      }
    }
  }
  return shelf;
}

export function mockListVoices(include: string[] = []): VoiceSample[] {
  const state = getState();
  if (include.length === 0) return state.voices;
  const known = new Set(state.voices.map((v) => v.id));
  const extra = include
    .filter((id) => id && !known.has(id))
    .map<VoiceSample>((id) => ({
      id,
      name: id,
      gender: "unspecified",
      personality: "Custom voice",
      use_case: "Assigned employee voice",
      languages: [...VOICE_LANGUAGES],
      native_languages: ["en-IN"],
      preview_language: "en-IN",
      sample_text: PREVIEW_LINES["en-IN"],
      featured: false,
      model: "AOTMS-V 3.6",
      tier: "standard",
    }));
  return [...state.voices, ...extra];
}

const HERO_INTRO_LINES: Record<string, string> = {
  "en-IN":
    "Hi! Welcome to AOTMS Global. I handle your inbound and outbound calls 24/7, qualify leads, book appointments, and connect warm to your team.",
  "hi-IN":
    "नमस्ते! AOTMS ग्लोबल में आपका स्वागत है। मैं आपकी इनबाउंड और आउटबाउंड कॉल्स संभालती हूँ और अपॉइंटमेंट बुक करती हूँ।",
  "te-IN":
    "నమస్కారం! AOTMS గ్లోబల్‌కు స్వాగతం. మీ ఇన్‌బౌండ్ మరియు అవుట్‌బౌండ్ కాల్స్ మరియు అపాయింట్‌మెంట్లను నేను నిర్వహిస్తాను.",
};

const SARVAM_SPEAKERS: Record<string, string> = {
  kavya_en_concierge: "kavya",
  ananya_hi_warm: "priya",
  rohan_hi_sales: "shubh",
  arjun_te_desk: "shubh",
  divya_ta_clinic: "kavya",
  neha_bn_care: "neha",
};

const sarvamAudioCache = new Map<string, string>();

async function synthesizeWithSarvam(
  text: string,
  language: string,
  voiceId?: string,
): Promise<string | null> {
  const apiKey = (process.env.SARVAM_API_KEY ?? "").trim();
  if (!apiKey) return null;

  const baseUrl = (process.env.SARVAM_BASE_URL ?? "https://api.sarvam.ai")
    .trim()
    .replace(/\/+$/, "");
  const model = (process.env.SARVAM_TTS_MODEL ?? "bulbul:v3").trim() || "bulbul:v3";
  const defaultSpeaker =
    (process.env.SARVAM_DEFAULT_SPEAKER ?? "shubh").trim() || "shubh";
  const speaker = (voiceId && SARVAM_SPEAKERS[voiceId]) || defaultSpeaker;
  const targetLanguageCode = language === "or-IN" ? "od-IN" : language;
  const cacheKey = `${model}:${speaker}:${targetLanguageCode}:${text}`;
  const cached = sarvamAudioCache.get(cacheKey);
  if (cached) return cached;

  try {
    const response = await fetch(`${baseUrl}/text-to-speech`, {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        inputs: [text],
        target_language_code: targetLanguageCode,
        speaker,
        model,
        speech_sample_rate: 22050,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    const payload = (await response.json().catch(() => null)) as
      | { audios?: string[] }
      | null;
    const audio = payload?.audios?.[0];
    if (typeof audio === "string" && audio.length > 0) {
      sarvamAudioCache.set(cacheKey, audio);
      return audio;
    }
    return null;
  } catch {
    return null;
  }
}

export async function mockPreviewVoice(
  voiceId: string,
  language?: string | null,
  scene?: string | null,
) {
  const lang = language && PREVIEW_LINES[language] ? language : "en-IN";
  const text =
    scene === "hero"
      ? HERO_INTRO_LINES[lang] ?? HERO_INTRO_LINES["en-IN"]
      : PREVIEW_LINES[lang] ?? PREVIEW_LINES["en-IN"];
  const sarvamAudio = await synthesizeWithSarvam(text, lang, voiceId);
  return {
    voice_id: voiceId,
    language: lang,
    text,
    audio_base64: sarvamAudio ?? createWaveSampleBase64(`${voiceId}:${lang}`),
    encoding: "wav",
  };
}

export function mockGreetingLine(name: string, language?: string | null) {
  const state = getState();
  const lang = language && GREETING_LINES[language] ? language : "en-IN";
  const [lead, tail] = GREETING_LINES[lang] ?? GREETING_LINES["en-IN"];
  const cleanName = name.trim();
  const text = cleanName ? `${lead} ${cleanName}, ${tail}` : `${lead}, ${tail}`;
  const nativeVoice = state.voices.find((voice) =>
    voice.native_languages?.includes(lang),
  );
  const voice = nativeVoice ?? state.voices[0];
  return {
    language: lang,
    text,
    voice_id: voice.id,
    voice_name: voice.name,
    native: Boolean(nativeVoice),
  };
}

export async function mockSpeakGreeting(name: string, language?: string | null) {
  const line = mockGreetingLine(name, language);
  const sarvamAudio = await synthesizeWithSarvam(line.text, line.language);
  return {
    ...line,
    audio_base64: sarvamAudio ?? createWaveSampleBase64(`${line.voice_id}:${line.text}`),
    encoding: "wav",
  };
}

export function mockImportVoice(form: FormData): VoiceSample {
  const state = getState();
  const name = String(form.get("name") ?? "Imported Voice").trim() || "Imported Voice";
  const language = String(form.get("language") ?? "en-IN").trim() || "en-IN";
  const previewLang = PREVIEW_LINES[language] ? language : "en-IN";
  const voice: VoiceSample = {
    id: nextId("voice-owned"),
    name,
    gender: "unspecified",
    personality: "Workspace voice clone",
    use_case: "Imported recording",
    languages: [...VOICE_LANGUAGES],
    native_languages: [previewLang],
    preview_language: previewLang,
    sample_text: PREVIEW_LINES[previewLang],
    featured: false,
    model: "AOTMS-V 3.6",
    tier: "premium",
    owned: true,
  };
  state.voices.unshift(voice);
  return voice;
}

export async function mockApiFetch<T>(
  rawPath: string,
  init: { method?: string; body?: unknown; form?: FormData } = {},
): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const [pathname, queryStr] = rawPath.split("?");
  const params = new URLSearchParams(queryStr ?? "");
  const state = getState();
  const now = new Date().toISOString();

  // ---- Voices ----
  if (pathname === "/voices" && method === "POST") {
    if (!init.form) {
      throw new MockApiError(422, "validation_error", "Attach a recording to import.");
    }
    return mockImportVoice(init.form) as T;
  }
  if (pathname === "/voices/greeting" && method === "GET") {
    return mockGreetingLine(
      params.get("name") ?? "",
      params.get("language"),
    ) as T;
  }
  if (pathname === "/voices/greeting" && method === "POST") {
    const body = (init.body ?? {}) as { name?: string; language?: string | null };
    return (await mockSpeakGreeting(body.name ?? "", body.language)) as T;
  }

  // ---- Employees ----
  if (pathname === "/employees" && method === "GET") {
    return {
      items: state.employees,
      meta: { total: state.employees.length },
    } as T;
  }

  if (pathname === "/employees" && method === "POST") {
    const body = (init.body ?? {}) as Record<string, unknown>;
    const name = String(body.name ?? "").trim();
    if (!name) {
      throw new MockApiError(422, "validation_error", "Give your employee a name.");
    }
    const defaultLang = String(body.default_language ?? "en-IN");
    const langs = Array.isArray(body.languages)
      ? (body.languages as { language_code: string; is_default: boolean }[])
      : [{ language_code: defaultLang, is_default: true }];

    const record: EmployeeRecord = {
      id: nextId("emp"),
      name,
      description: body.purpose ? String(body.purpose) : null,
      purpose: body.purpose ? String(body.purpose) : "AI employee",
      business_category: body.business_category ? String(body.business_category) : null,
      system_prompt: String(body.system_prompt ?? ""),
      personality: null,
      conversation_objectives: null,
      interaction_rules: null,
      closing_instruction: null,
      first_message: body.first_message ? String(body.first_message) : "",
      end_call_message: null,
      voice: String(body.voice ?? "ananya_hi_warm"),
      model: String(body.model ?? "sarvam-m"),
      default_language: defaultLang,
      status: "draft",
      total_calls: 0,
      success_rate: 0,
      last_active_at: null,
      created_at: now,
      languages: langs,
      configuration_version: 1,
      calling: {
        enabled: false,
        state: "not_configured",
        simulated: true,
        connected: false,
        last_checked_at: now,
        action_required: null,
      },
    };
    state.employees.unshift(record);
    return record as T;
  }

  if (pathname === "/employees/dedupe" && method === "POST") {
    return {
      scanned: state.employees.length,
      duplicates: 0,
      archived_ids: [],
    } as T;
  }

  if (pathname === "/employees/import" && method === "POST") {
    return {
      fetched: state.employees.length,
      created: 0,
      updated: 0,
      skipped: state.employees.length,
      items: [],
    } as T;
  }

  const empActionMatch = pathname.match(
    /^\/employees\/([^/]+)\/(status|calling\/enable|calling\/disable)$/,
  );
  if (empActionMatch && method === "POST") {
    const [, id, action] = empActionMatch;
    const emp = state.employees.find((item) => item.id === id);
    if (!emp) throw new MockApiError(404, "not_found", "Employee not found.");

    if (action === "status") {
      const body = (init.body ?? {}) as { status?: string };
      const nextStatus = body.status ?? emp.status;
      emp.status = nextStatus;
      emp.calling = {
        enabled: nextStatus === "active",
        state:
          nextStatus === "active"
            ? "live"
            : nextStatus === "paused"
              ? "paused"
              : "not_configured",
        simulated: true,
        connected: nextStatus === "active",
        last_checked_at: now,
        action_required: null,
      };
    } else if (action === "calling/enable") {
      emp.status = "active";
      emp.calling = {
        enabled: true,
        state: "live",
        simulated: true,
        connected: true,
        last_checked_at: now,
        action_required: null,
      };
    } else if (action === "calling/disable") {
      emp.status = "paused";
      emp.calling = {
        enabled: false,
        state: "paused",
        simulated: true,
        connected: true,
        last_checked_at: now,
        action_required: null,
      };
    }
    return emp as T;
  }

  const empMatch = pathname.match(/^\/employees\/([^/]+)$/);
  if (empMatch) {
    const id = empMatch[1];
    const emp = state.employees.find((item) => item.id === id);
    if (!emp) throw new MockApiError(404, "not_found", "Employee not found.");

    if (method === "GET") return emp as T;

    if (method === "PATCH") {
      const body = (init.body ?? {}) as Record<string, unknown>;
      if (body.name !== undefined) emp.name = String(body.name);
      if (body.purpose !== undefined) emp.purpose = String(body.purpose);
      if (body.system_prompt !== undefined) emp.system_prompt = String(body.system_prompt);
      if (body.first_message !== undefined) emp.first_message = String(body.first_message);
      if (body.description !== undefined) emp.description = String(body.description);
      if (body.conversation_objectives !== undefined) {
        emp.conversation_objectives = String(body.conversation_objectives);
      }
      if (body.interaction_rules !== undefined) {
        emp.interaction_rules = String(body.interaction_rules);
      }
      if (body.end_call_message !== undefined) {
        emp.end_call_message = String(body.end_call_message);
      }
      if (body.closing_instruction !== undefined) {
        emp.closing_instruction = String(body.closing_instruction);
      }
      if (body.voice !== undefined) emp.voice = String(body.voice);
      if (body.model !== undefined) emp.model = String(body.model);
      if (body.default_language !== undefined) {
        emp.default_language = String(body.default_language);
      }
      if (Array.isArray(body.languages)) {
        emp.languages = body.languages as { language_code: string; is_default: boolean }[];
      }
      emp.configuration_version += 1;
      return emp as T;
    }
  }

  // ---- Leads ----
  if (pathname === "/leads" && method === "GET") {
    return { items: state.leads } as T;
  }

  if (pathname === "/leads" && method === "POST") {
    const body = (init.body ?? {}) as {
      contact?: { full_name?: string; phone?: string; email?: string; identity?: string };
      employee_id?: string;
      source?: string;
      source_detail?: string;
      notes?: string;
      status?: string;
    };
    const record: LeadRecord = {
      id: nextId("lead"),
      source: body.source ?? "instant",
      source_detail: body.source_detail ?? "instant_leads_manual",
      status: body.status ?? "new",
      employee_id: body.employee_id ?? null,
      notes: body.notes ?? null,
      last_contacted_at: body.status && body.status !== "new" ? now : null,
      custom_fields: body.contact?.identity ? { identity: body.contact.identity } : {},
      contact: {
        id: nextId("contact"),
        full_name: body.contact?.full_name ?? "Lead",
        phone: body.contact?.phone ?? "",
        email: body.contact?.email ?? null,
        company: null,
        city: null,
        is_dnc: false,
      },
    };
    state.leads.unshift(record);
    return record as T;
  }

  if (pathname === "/leads/bulk" && method === "POST") {
    const body = (init.body ?? {}) as {
      leads?: { full_name?: string; phone?: string; email?: string; identity?: string }[];
      employee_id?: string;
      source?: string;
      source_detail?: string;
    };
    const rows = Array.isArray(body.leads) ? body.leads : [];
    const createdPhones: string[] = [];
    const leadIds: string[] = [];

    for (const item of rows) {
      const id = nextId("lead");
      const phone = String(item.phone ?? "").trim();
      const record: LeadRecord = {
        id,
        source: body.source ?? "instant",
        source_detail: body.source_detail ?? "instant_leads_upload",
        status: "new",
        employee_id: body.employee_id ?? null,
        notes: null,
        last_contacted_at: null,
        custom_fields: item.identity ? { identity: item.identity } : {},
        contact: {
          id: nextId("contact"),
          full_name: String(item.full_name ?? "Lead").trim(),
          phone,
          email: item.email ? String(item.email).trim() : null,
          company: null,
          city: null,
          is_dnc: false,
        },
      };
      state.leads.unshift(record);
      createdPhones.push(phone);
      leadIds.push(id);
    }

    return {
      created: leadIds.length,
      skipped: 0,
      errors: [],
      created_phones: createdPhones,
      lead_ids: leadIds,
    } as T;
  }

  const leadMatch = pathname.match(/^\/leads\/([^/]+)$/);
  if (leadMatch) {
    const id = leadMatch[1];
    const index = state.leads.findIndex((item) => item.id === id);
    if (index === -1) throw new MockApiError(404, "not_found", "Lead not found.");
    const lead = state.leads[index];

    if (method === "PATCH") {
      const body = (init.body ?? {}) as Record<string, unknown>;
      if (lead.contact) {
        if (body.full_name !== undefined) lead.contact.full_name = String(body.full_name);
        if (body.phone !== undefined) lead.contact.phone = String(body.phone);
        if (body.email !== undefined) {
          lead.contact.email = String(body.email) || null;
        }
      }
      if (body.identity !== undefined) {
        lead.custom_fields = { ...lead.custom_fields, identity: String(body.identity) };
      }
      if (body.status !== undefined) lead.status = String(body.status);
      if (body.employee_id !== undefined) {
        lead.employee_id = body.employee_id ? String(body.employee_id) : null;
      }
      return lead as T;
    }

    if (method === "DELETE") {
      state.leads.splice(index, 1);
      return { message: "Lead deleted." } as T;
    }
  }

  // ---- Phone numbers ----
  if (pathname === "/phone-numbers" && method === "GET") {
    return {
      items: state.numbers,
      meta: { total: state.numbers.length },
    } as T;
  }

  if (pathname === "/phone-numbers/catalogue" && method === "GET") {
    return TELEPHONY_MARKETS.map((market) => ({
      country_code: market.country_code,
      country: market.country,
      dial_code: market.dial_code,
      capabilities: [...market.capabilities],
      regions: market.regions.map((r) => ({
        region: r.region,
        monthly_cost_inr: r.monthly_cost_inr,
        setup_cost_inr: r.setup_cost_inr,
      })),
    })) as T;
  }

  if (pathname === "/phone-numbers/available" && method === "GET") {
    const heldDigits = new Set(state.numbers.map((item) => digitsOnly(item.number)));
    const countryCode = (params.get("country_code") ?? "").trim().toUpperCase();
    const regionName = (params.get("region") ?? "").trim().toLowerCase();
    const capability = (params.get("capability") ?? "").trim().toLowerCase();
    const qDigits = digitsOnly(params.get("q") ?? "");
    const limit = Math.min(100, Math.max(1, Number(params.get("limit") ?? "24") || 24));

    const results = buildAvailableCatalogue()
      .filter((item) => !heldDigits.has(item._digits))
      .filter((item) => (!countryCode ? true : item.country_code === countryCode))
      .filter((item) => (!regionName ? true : item.region.toLowerCase() === regionName))
      .filter((item) => (!capability ? true : item.capabilities.includes(capability)))
      .filter((item) => (!qDigits ? true : item._digits.includes(qDigits)))
      .slice(0, limit)
      .map((item) => ({
        number: item.number,
        formatted: item.formatted,
        country_code: item.country_code,
        country: item.country,
        dial_code: item.dial_code,
        region: item.region,
        provider: item.provider,
        capabilities: item.capabilities,
        monthly_cost_inr: item.monthly_cost_inr,
        setup_cost_inr: item.setup_cost_inr,
      }));

    return results as T;
  }

  if (pathname === "/phone-numbers/sync" && method === "GET") {
    const active = state.numbers.filter((n) => n.status === "active").length;
    const pending = state.numbers.filter((n) => n.status === "pending").length;
    const released = state.numbers.filter((n) => n.status === "released").length;
    const held = state.numbers.filter((n) => n.status !== "released");
    const assigned = held.filter((n) => Boolean(n.employee_id)).length;
    const byCountry = new Map<string, number>();
    for (const row of held) {
      byCountry.set(row.country_code, (byCountry.get(row.country_code) ?? 0) + 1);
    }

    const summary: InventorySummary = {
      status: "manual",
      inventory_source: "manual",
      connection_id: "aotms-demo-sip",
      checked_at: now,
      local_total: state.numbers.length,
      local_active: active,
      local_pending: pending,
      local_released: released,
      assigned,
      unassigned: held.length - assigned,
      by_country: Array.from(byCountry.entries()).map(([country, numbers]) => ({
        country,
        numbers,
      })),
      quota: {
        plan: "Growth",
        limit: 10,
        current: held.length,
        remaining: Math.max(0, 10 - held.length),
      },
    };
    return summary as T;
  }

  if (pathname === "/phone-numbers/purchase" && method === "POST") {
    const body = (init.body ?? {}) as {
      number?: string;
      label?: string | null;
      employee_id?: string | null;
      capabilities?: string[];
    };
    const rawNum = String(body.number ?? "").trim();
    const targetDigits = digitsOnly(rawNum);
    if (state.numbers.some((n) => digitsOnly(n.number) === targetDigits)) {
      throw new MockApiError(409, "number_taken", "This workspace already holds that number.");
    }
    const shelfItem = buildAvailableCatalogue().find((item) => item._digits === targetDigits);
    const row: PhoneNumberRow = {
      id: nextId("num"),
      number: shelfItem?.number ?? rawNum,
      label: body.label ?? shelfItem?.region ?? null,
      country_code: shelfItem?.country_code ?? "IN",
      provider: shelfItem?.provider ?? "aotms_sip",
      status: "active",
      employee_id: body.employee_id ?? null,
      capabilities: body.capabilities ?? ["inbound", "outbound"],
      monthly_cost_inr: shelfItem?.monthly_cost_inr ?? 499,
      created_at: now,
      routing: {
        state: body.employee_id ? "active" : "unconfigured",
        confirmed: Boolean(body.employee_id),
        detail: body.employee_id ? "Routed in local demo workspace" : null,
        checked_at: now,
      },
    };
    state.numbers.unshift(row);
    return {
      number: row,
      setup_cost_inr: shelfItem?.setup_cost_inr ?? 0,
      simulated: true,
    } as T;
  }

  if (pathname === "/phone-numbers/attach" && method === "POST") {
    const body = (init.body ?? {}) as {
      number?: string;
      label?: string | null;
      country_code?: string;
      employee_id?: string | null;
      capabilities?: string[];
    };
    const rawNum = String(body.number ?? "").trim();
    const targetDigits = digitsOnly(rawNum);
    const existing = state.numbers.find((n) => digitsOnly(n.number) === targetDigits);
    if (existing) {
      return { number: existing, created: false, source: "console" } as T;
    }
    const row: PhoneNumberRow = {
      id: nextId("num"),
      number: rawNum,
      label: body.label ?? null,
      country_code: body.country_code ?? "IN",
      provider: "aotms_sip",
      status: "active",
      employee_id: body.employee_id ?? null,
      capabilities: body.capabilities ?? ["inbound", "outbound"],
      monthly_cost_inr: 499,
      created_at: now,
      routing: {
        state: body.employee_id ? "active" : "unconfigured",
        confirmed: Boolean(body.employee_id),
        detail: body.employee_id ? "Routed in local demo workspace" : null,
        checked_at: now,
      },
    };
    state.numbers.unshift(row);
    return { number: row, created: true, source: "console" } as T;
  }

  const numAssignMatch = pathname.match(/^\/phone-numbers\/([^/]+)\/assign$/);
  if (numAssignMatch && method === "POST") {
    const row = state.numbers.find((n) => n.id === numAssignMatch[1]);
    if (!row) throw new MockApiError(404, "not_found", "Phone number not found.");
    const body = (init.body ?? {}) as { employee_id?: string | null };
    row.employee_id = body.employee_id ?? null;
    row.routing = {
      state: row.employee_id ? "active" : "unconfigured",
      confirmed: Boolean(row.employee_id),
      detail: row.employee_id ? "Routed in local demo workspace" : null,
      checked_at: now,
    };
    return row as T;
  }

  const numMatch = pathname.match(/^\/phone-numbers\/([^/]+)$/);
  if (numMatch) {
    const row = state.numbers.find((n) => n.id === numMatch[1]);
    if (!row) throw new MockApiError(404, "not_found", "Phone number not found.");

    if (method === "GET") return row as T;

    if (method === "PATCH") {
      const body = (init.body ?? {}) as { label?: string | null; capabilities?: string[] };
      if (body.label !== undefined) row.label = body.label;
      if (Array.isArray(body.capabilities)) row.capabilities = body.capabilities;
      return row as T;
    }

    if (method === "DELETE") {
      row.status = "released";
      row.employee_id = null;
      row.routing = {
        state: "unconfigured",
        confirmed: false,
        detail: null,
        checked_at: now,
      };
      return { message: "Phone number released. Its records are kept." } as T;
    }
  }

  throw new MockApiError(404, "not_found", `Unsupported mock endpoint: ${method} ${pathname}`);
}
