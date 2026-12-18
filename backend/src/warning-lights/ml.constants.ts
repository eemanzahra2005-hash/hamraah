// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// Day 12: injection token for "the thing that finds warning lights on a
// photo" (same idea as OCR_SERVICE on Day 5 and AI_PROVIDER on Day 6).
// WarningLightsService only knows the MlService interface:
//   ML_SERVICE_URL set   -> HttpMlService (calls the Python ML service)
//   ML_SERVICE_URL empty -> UnavailableMlService ("detector unavailable")
// A unit test simply gives a fake object for this token.
export const ML_SERVICE = Symbol('ML_SERVICE');

// The first photo can take a few seconds (the Python service loads the
// model then); after that about 0.1 s. The customer waits on the screen.
export const ML_PREDICT_TIMEOUT_MS = 20_000;
// /health is only a status check: answer fast or count as "down"
export const ML_HEALTH_TIMEOUT_MS = 3_000;

// What the customer reads when no detection is possible
export const DETECTOR_MESSAGES = {
  MODEL_NOT_TRAINED:
    'The warning-light detector is not trained yet. Please try again later, or look your light up in the guide.',
  UNAVAILABLE:
    'The warning-light detector is unavailable right now. Please try again in a few minutes, or look your light up in the guide.',
} as const;

// The upload rules (the same as the ML service checks again)
export const WARNING_PHOTO_FIELD = 'image';
export const MAX_WARNING_PHOTO_MB = 5;
