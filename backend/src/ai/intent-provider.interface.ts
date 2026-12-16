// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  MechanicProblem,
  ServiceCode,
  TyrePosition,
  TyreProblem,
  VehicleType,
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
