// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { WarningSeverity } from '../common/enums';
import type { WarningLightFact } from './intent-provider.interface';

// Day 12: the short explanation of a warning-light scan.
// explainByRules() = the offline version (always works, Gemini's fallback);
// cleanGeminiExplanation() = the safety check of Gemini's version.

export const MAX_EXPLANATION_LENGTH = 600;

const RANK: Record<WarningSeverity, number> = {
  [WarningSeverity.STOP_NOW]: 3,
  [WarningSeverity.SERVICE_SOON]: 2,
  [WarningSeverity.INFO]: 1,
};

// One sentence per severity: what the colour means for the driver
const SEVERITY_SENTENCE: Record<WarningSeverity, string> = {
  [WarningSeverity.STOP_NOW]: 'Stop as soon as it is safe and do not drive on.',
  [WarningSeverity.SERVICE_SOON]:
    'You can drive carefully, but have it checked soon.',
  [WarningSeverity.INFO]: 'This is a reminder, not a fault.',
};

export const worstFirst = (lights: WarningLightFact[]) =>
  [...lights].sort((a, b) => RANK[b.severity] - RANK[a.severity]);

// Lower-case the first letter so the meaning reads inside a sentence
const lowerFirst = (text: string) =>
  text.charAt(0).toLowerCase() + text.slice(1);

// Template sentences from the JSON facts: no internet, no API key
export function explainByRules(lights: WarningLightFact[]): string {
  if (lights.length === 0) {
    return 'No warning lights were found on this photo.';
  }
  const [first, ...others] = worstFirst(lights);
  const parts = [
    others.length
      ? `We found ${lights.length} warning lights. The most urgent is the ${first.name} light: ${lowerFirst(first.meaning)}`
      : `The ${first.name} light is on: ${lowerFirst(first.meaning)}`,
    SEVERITY_SENTENCE[first.severity],
  ];
  if (first.whatToDo[0]) parts.push(`First: ${lowerFirst(first.whatToDo[0])}`);
  if (others.length) {
    parts.push(`Also on: ${others.map((light) => light.name).join(', ')}.`);
  }
  return shorten(parts.join(' '));
}

// NEVER trust AI output (the same rule as sanitiseIntent on Day 6):
// - plain text only (no markdown), one paragraph, at most 600 characters
// - if a STOP_NOW light was found, the text MUST tell the driver to stop.
//   Otherwise we throw, and the caller uses the rule-based text instead.
export function cleanGeminiExplanation(
  raw: string,
  lights: WarningLightFact[],
): string {
  const text = shorten(
    raw
      .replace(/[*_#`>]/g, '') // markdown symbols
      .replace(/\s+/g, ' ')
      .trim(),
  );
  if (text.length < 20) throw new Error('Gemini sent an empty explanation');
  const mustStop = lights.some(
    (light) => light.severity === WarningSeverity.STOP_NOW,
  );
  if (mustStop && !/\b(stop|pull over)\b/i.test(text)) {
    throw new Error('Gemini did not say to stop for a STOP_NOW light');
  }
  return text;
}

// Cut at the last full sentence that fits
function shorten(text: string): string {
  if (text.length <= MAX_EXPLANATION_LENGTH) return text;
  const cut = text.slice(0, MAX_EXPLANATION_LENGTH);
  const end = cut.lastIndexOf('. ');
  return end > 100 ? cut.slice(0, end + 1) : `${cut.trimEnd()}…`;
}
