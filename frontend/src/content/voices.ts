/**
 * The shape of `GET /api/v1/voices`, and the line every preview speaks.
 *
 * The catalogue itself is not bundled. Each voice is a Cartesia voice, listed
 * live when the dashboard picker mounts, so a voice the provider publishes or
 * retires appears or disappears without a deploy. The marketing site lists no
 * voices and has no catalogue route; only the employee voice picker reads this
 * module.
 */

/** One accent a voice is listed with, as the provider states it. */
export type VoiceAccent = {
  /** The provider's accent id, such as `telangana`. */
  id: string;
  /**
   * The provider's display name for the accent (`Telangana`), resolved from its
   * accent catalogue. Empty when that catalogue could not be read, so a row
   * prints the locale rather than inventing a word.
   */
  name: string;
  /** The locale the accent belongs to, such as `te-IN`. */
  locale: string;
  /** True when the provider says the voice is a native of this accent. */
  native: boolean;
};

/** One entry of `GET /api/v1/voices` - the live voice library. */
export type VoiceSample = {
  /** The provider's own voice id. It is also what an employee row stores. */
  id: string;
  /** The voice's published name - the only label a card prints. */
  name: string;
  /** `neutral` and `unspecified` are honest values where the voice is neither. */
  gender: "female" | "male" | "neutral" | "unspecified";
  /** The provider's tagline, or "" where it publishes none. */
  personality: string;
  use_case: string;
  languages: { code: string; label: string }[];
  /**
   * The calling languages the provider says this voice speaks as a native. A
   * voice is offered in all of them; being native in one is what the premium
   * rate pays for.
   */
  native_languages?: string[];
  /** The accents the provider lists this voice with, and where it is native. */
  accents?: VoiceAccent[];
  preview_language: string;
  /** The exact line the preview endpoint synthesises. */
  sample_text: string;
  featured: boolean;
  /** The public name of the model the voice is synthesised with. */
  model: string;
  /** What the call is billed at: a voice the workspace owns, or a native of a calling language. */
  tier: "premium" | "standard";
  /**
   * True when this workspace owns the voice - it was imported here from a
   * recording - so it is listed under the picker's own voices rather than in
   * the shared library.
   */
  owned?: boolean;
};

/**
 * The line every preview speaks, per language.
 *
 * Mirrors `PREVIEW_LINES` in `Backend/app/core/constants.py`: one short clause,
 * written in its own script because the voice reads the text as written. The
 * catalogue payload only carries the default line, so the picker reads its own
 * copy to show what the sample will actually say in the chosen language.
 */
export const PREVIEW_LINES: Record<string, string> = {
  "en-IN": "Hi, this is how I speak.",
  "hi-IN": "नमस्ते, यह मेरी आवाज़ है।",
  "bn-IN": "নমস্কার, এটি আমার কণ্ঠ।",
  "ta-IN": "வணக்கம், இது என் குரல்.",
  "te-IN": "హాయ్, ఇది నా గొంతు.",
  "gu-IN": "નમસ્તે, આ મારો અવાજ છે.",
  "kn-IN": "ನಮಸ್ಕಾರ, ಇದು ನನ್ನ ಧ್ವನಿ.",
  "ml-IN": "ഹായ്, ഇത് എന്റെ ശബ്ദമാണ്.",
  "mr-IN": "नमस्कार, हा माझा आवाज आहे.",
  "pa-IN": "ਸਤ ਸ੍ਰੀ ਅਕਾਲ, ਇਹ ਮੇਰੀ ਆਵਾਜ਼ ਹੈ।",
  "or-IN": "ନମସ୍କାର, ଏହା ମୋର ସ୍ୱର।",
};
