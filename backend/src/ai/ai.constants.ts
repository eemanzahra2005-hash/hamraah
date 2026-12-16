// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// Day 6: injection token for "the thing that understands what the customer
// said". Gemini when GEMINI_API_KEY is set, otherwise the offline keyword
// rules. The controller only knows the IntentProvider interface.
export const AI_PROVIDER = Symbol('AI_PROVIDER');

// What the customer spoke (the phone's speech-to-text gives us the text)
export const VOICE_LANGS = ['ur', 'en'] as const;
export type VoiceLang = (typeof VOICE_LANGS)[number];

// Google Gemini REST API. The key is sent in a header (x-goog-api-key),
// never in the URL, so it cannot end up in a log line.
export const GEMINI_API_URL =
  'https://generativelanguage.googleapis.com/v1beta/models';
// "-latest" alias = Google's current Flash model; GEMINI_MODEL in .env
// can name a fixed one instead
export const DEFAULT_GEMINI_MODEL = 'gemini-flash-latest';
// A customer is waiting on the screen: after 8 s we use the rules instead
export const GEMINI_TIMEOUT_MS = 8000;

// The longest text we accept (about a minute of speech)
export const MAX_VOICE_TEXT = 500;
