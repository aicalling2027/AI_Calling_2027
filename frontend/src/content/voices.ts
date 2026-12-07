/**
 * The shape of `GET /api/v1/voices`, and the line every preview speaks.
 *
 * The catalogue itself is not bundled any more. Each voice is a Cartesia voice,
 * listed live when the page mounts, so a voice the provider publishes or retires
 * appears or disappears without a deploy. Only `/voices` and the dashboard's
 * voice picker read this module; the landing page lists no voices at all.
 */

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
  preview_language: string;
  /** The exact line the preview endpoint synthesises. */
  sample_text: string;
  featured: boolean;
  /** The public name of the model the voice is synthesised with. */
  model: string;
  /** What the call is billed at: only Pro voice clones are Premium. */
  tier: "premium" | "standard";
};

/**
 * The line every preview speaks, per language.
 *
 * Mirrors `PREVIEW_LINES` in `Backend/app/core/constants.py`: one short clause,
 * written in its own script because the voice reads the text as written. The
 * catalogue payload only carries the default line, so `/voices` reads its own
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
