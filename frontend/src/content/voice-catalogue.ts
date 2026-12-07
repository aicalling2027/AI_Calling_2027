/**
 * The part of the voice library the provider does not publish.
 *
 * `content/voices.ts` holds the payload's shape; the catalogue itself is listed
 * live from the provider. Two things stay ours to decide and live here: the rate
 * a voice is billed at, and the words the site uses for the languages. A card
 * prints the voice's own name, because that is the only label the provider
 * publishes and inventing a code would be a second name to keep in step.
 */

import type { VoiceSample } from "@/content/voices";

export type VoiceTier = "premium" | "standard";

/** One language a voice is offered in, as the backend sends it. */
export type VoiceLanguage = VoiceSample["languages"][number];

export type VoicePlan = {
  label: string;
  /** Rupees per connected minute. */
  rate: number;
  /** One line on when this band applies, shown in the hero rate panel. */
  blurb: string;
};

export const VOICE_PLANS: Record<VoiceTier, VoicePlan> = {
  premium: {
    label: "Premium",
    rate: 7,
    blurb:
      "Voices that speak your calling language as a native, and the ones your workspace owns.",
  },
  standard: {
    label: "Standard",
    rate: 5,
    blurb:
      "The provider's other voices: offered in every language, native in one outside your calls.",
  },
};

/** Display order for the mode filter and the hero rate panel. */
export const VOICE_TIER_ORDER: readonly VoiceTier[] = ["premium", "standard"];

/**
 * The band a library row is sold at.
 *
 * Read from the payload, never from a local list: the backend prices a voice
 * from what the provider states about it - this workspace owns it, or it is a
 * native of one of the calling languages - so a voice imported here is Premium
 * the moment it exists. A payload without a band is billed at the lower rate
 * rather than the higher one.
 */
export const tierOfSample = (voice: { tier?: VoiceTier }): VoiceTier =>
  voice.tier === "premium" ? "premium" : "standard";

export const planOfSample = (voice: { tier?: VoiceTier }): VoicePlan =>
  VOICE_PLANS[tierOfSample(voice)];

/** Language codes written the way their own speakers write them. */
const NATIVE_LANGUAGE: Record<string, string> = {
  "en-IN": "English",
  "hi-IN": "हिन्दी",
  "ta-IN": "தமிழ்",
  "te-IN": "తెలుగు",
  "kn-IN": "ಕನ್ನಡ",
  "ml-IN": "മലയാളം",
  "gu-IN": "ગુજરાતી",
  "bn-IN": "বাংলা",
  "mr-IN": "मराठी",
  "pa-IN": "ਪੰਜਾਬੀ",
  "or-IN": "ଓଡ଼ିଆ",
  "as-IN": "অসমীয়া",
  "ur-IN": "اردو",
  "ne-IN": "नेपाली",
  "kok-IN": "कोंकणी",
  "sa-IN": "संस्कृतम्",
  "mai-IN": "मैथिली",
  "sd-IN": "سنڌي",
};

export const nativeName = (code: string): string => NATIVE_LANGUAGE[code] ?? code;

/**
 * Every language a voice can be heard in, in the order the employee form lists
 * them.
 *
 * Mirrors `SPEECH_LANGUAGES` in `Backend/app/core/constants.py`: it is the set
 * the previews are synthesised in and the set the employee form offers, so the
 * two cannot disagree about what "this language" means.
 */
export const VOICE_LANGUAGES: readonly VoiceLanguage[] = [
  { code: "hi-IN", label: "Hindi" },
  { code: "en-IN", label: "English (India)" },
  { code: "mr-IN", label: "Marathi" },
  { code: "ta-IN", label: "Tamil" },
  { code: "te-IN", label: "Telugu" },
  { code: "kn-IN", label: "Kannada" },
  { code: "ml-IN", label: "Malayalam" },
  { code: "gu-IN", label: "Gujarati" },
  { code: "bn-IN", label: "Bengali" },
  { code: "pa-IN", label: "Punjabi" },
  { code: "or-IN", label: "Odia" },
];

/** The display string the bundle uses for a voice that speaks all of them. */
export const ALL_LANGUAGES_LABEL = "All supported languages";

/** How many languages one voice can be heard in. */
export const VOICE_LANGUAGE_COUNT = VOICE_LANGUAGES.length;

const CODE_BY_LABEL = new Map(VOICE_LANGUAGES.map((entry) => [entry.label, entry.code]));
// The employee form writes "English" where the provider writes "English (India)".
CODE_BY_LABEL.set("English", "en-IN");

/** The code behind a language name, for a language stored as display text. */
export const languageCodeOf = (label: string): string | undefined =>
  CODE_BY_LABEL.get(label.trim());

/**
 * Which language a card leads with. With no filter the voice keeps its own
 * preview language; with a filter it leads with the language the visitor came
 * for, which is also the one played.
 */
export function languagesOf(
  voice: VoiceSample,
  language: string,
): { primary: VoiceLanguage; also: VoiceLanguage[] } {
  const chosen = voice.languages.some((item) => item.code === language)
    ? language
    : voice.preview_language;
  const primary =
    voice.languages.find((item) => item.code === chosen) ?? voice.languages[0];
  return {
    primary,
    also: voice.languages.filter((item) => item.code !== primary?.code),
  };
}
