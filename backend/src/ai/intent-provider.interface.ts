// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  MechanicProblem,
  ServiceCode,
  TyrePosition,
  TyreProblem,
  VehicleType,
  WarningSeverity,
} from '../common/enums';
import type { VoiceLang } from './ai.constants';

// What we understood from one sentence. The frontend uses it to fill in the
// booking form; the customer still checks it and presses "Get quote".
// Optional fields are left out when they were not said.
export interface VoiceIntent {
  serviceCode: ServiceCode | null; // null = not understood
  litres?: number; // FUEL only
  problem?: TyreProblem | MechanicProblem; // TYRE or MECHANIC
  tyrePosition?: TyrePosition; // TYRE only
  vehicleType?: VehicleType;
  placeText?: string; // e.g. "F-7 Markaz" (the map still needs a pin)
  confidence: number; // 0 to 1
  provider: 'gemini' | 'rules'; // who answered
}

// The contract of every implementation (Gemini, keyword rules)
export interface IntentProvider {
  detect(text: string, lang: VoiceLang): Promise<VoiceIntent>;
}

// ---------- Day 12: explaining dashboard warning lights ----------

// What the AI is told about one light found on the photo. The FACTS come
// from backend/data/warning-lights.json; the AI only puts them into a few
// friendly sentences, it never decides how dangerous a light is.
export interface WarningLightFact {
  name: string; // e.g. "Engine temperature"
  severity: WarningSeverity;
  meaning: string;
  whatToDo: string[];
}

export interface WarningExplanation {
  text: string;
  provider: 'gemini' | 'rules';
}

export interface WarningLightExplainer {
  explainWarningLights(lights: WarningLightFact[]): Promise<WarningExplanation>;
}

// What the AI_PROVIDER token gives: both jobs, from the same provider
// (Gemini with a key, otherwise the offline rules)
export type AiProvider = IntentProvider & WarningLightExplainer;
