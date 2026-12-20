// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable } from '@nestjs/common';
import {
  MechanicProblem,
  ServiceCode,
  TyrePosition,
  TyreProblem,
  VehicleType,
} from '../common/enums';
import type { VoiceLang } from './ai.constants';
import type {
  AiProvider,
  VoiceIntent,
  WarningExplanation,
  WarningLightFact,
} from './intent-provider.interface';
import { explainByRules } from './warning-explanation';

// ---------- Keywords ----------
// English, Roman Urdu (Urdu typed in English letters, with its common
// spellings) and Urdu script. "strong" words name the service and count 2
// points, "weak" words only hint at it and count 1.
// prettier-ignore
const KEYWORDS: Record<ServiceCode, { strong: string[]; weak: string[] }> = {
  [ServiceCode.FUEL]: {
    strong: ['petrol', 'peterol', 'diesel', 'deisel', 'fuel', 'tel', 'tail'],
    weak: ['khatam', 'khtm', 'tanki', 'empty tank'],
  },
  [ServiceCode.TYRE]: {
    strong: ['puncture', 'puncher', 'panchar', 'pancher', 'tyre', 'tire'],
    weak: ['tyer', 'pahiya', 'pahiye', 'pahia', 'wheel', 'flat', 'burst'],
  },
  [ServiceCode.BATTERY]: {
    strong: ['battery', 'batery', 'bettery', 'betri', 'jump start', 'jumpstart'],
    weak: ['self nahi', 'cell', 'dead', 'jump'],
  },
  [ServiceCode.MECHANIC]: {
    strong: ['mechanic', 'mekanic', 'mistri', 'engine', 'injan', 'overheat'],
    weak: [
      'gaari band', 'gari band', 'gaadi band', 'gadi band', 'car band',
      'start nahi', 'start nahin', 'start nai', 'chal nahi', 'brake', 'clutch',
      'gear', 'garam', 'awaz', 'leak', 'broke down', 'breakdown',
      'not starting', 'won t start', 'wont start',
    ],
  },
  [ServiceCode.TOWING]: {
    strong: ['tow', 'towing', 'kheench', 'khench', 'lifter'],
    weak: ['accident', 'workshop tak', 'le jao', 'le jayen'],
  },
};

// Urdu script, added to the same lists
// prettier-ignore
const URDU: Record<ServiceCode, { strong: string[]; weak: string[] }> = {
  [ServiceCode.FUEL]: { strong: ['پٹرول', 'پیٹرول', 'ڈیزل', 'تیل', 'فیول'], weak: ['ختم', 'ٹنکی'] },
  [ServiceCode.TYRE]: { strong: ['پنکچر', 'ٹائر'], weak: ['پہیہ', 'پہیے', 'پھٹ'] },
  [ServiceCode.BATTERY]: { strong: ['بیٹری'], weak: ['سیلف'] },
  [ServiceCode.MECHANIC]: {
    strong: ['مکینک', 'مستری', 'انجن'],
    weak: ['گاڑی بند', 'اسٹارٹ نہیں', 'سٹارٹ نہیں', 'چل نہیں', 'بریک', 'گرم'],
  },
  [ServiceCode.TOWING]: { strong: ['کھینچ', 'لفٹر', 'ٹو'], weak: ['ایکسیڈنٹ'] },
};

// Number words that can come before "litre"
// prettier-ignore
const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  ek: 1, aik: 1, do: 2, teen: 3, char: 4, chaar: 4, panch: 5, paanch: 5,
  chay: 6, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10,
  'ایک': 1, 'دو': 2, 'تین': 3, 'چار': 4, 'پانچ': 5, 'چھ': 6, 'سات': 7, 'آٹھ': 8, 'نو': 9, 'دس': 10,
};
const LITRE_RE = new RegExp(
  `(?:^| )(\\d+(?:\\.\\d+)?|${Object.keys(NUMBER_WORDS).join('|')}) ?` +
    '(?:litres?|liters?|ltrs?|l|لیٹر)(?= |$)',
);

// Which tyre: a front/rear word plus a left/right word
// prettier-ignore
const FRONT = ['front', 'aage', 'aagay', 'agla', 'agle', 'agli', 'آگے', 'اگلا', 'اگلے'];
// prettier-ignore
const REAR = ['rear', 'back', 'peeche', 'peechay', 'pichla', 'pichle', 'پیچھے', 'پچھلا', 'پچھلے'];
// prettier-ignore
const LEFT = ['left', 'baen', 'bayen', 'baayen', 'ulta', 'بائیں', 'الٹا'];
// prettier-ignore
const RIGHT = ['right', 'daen', 'dayen', 'daayen', 'seedha', 'sidha', 'دائیں', 'سیدھا'];

// prettier-ignore
const BIKE_WORDS = ['bike', 'motorbike', 'motorcycle', 'motor cycle', 'scooty', 'بائیک', 'موٹر سائیکل', 'موٹرسائیکل'];
// prettier-ignore
const CAR_WORDS = ['car', 'gaari', 'gari', 'gaadi', 'gadi', 'گاڑی', 'کار'];

// First match wins (most specific first)
// prettier-ignore
const TYRE_PROBLEMS: [TyreProblem, string[]][] = [
  [TyreProblem.BURST, ['burst', 'phat', 'phatt', 'پھٹ']],
  [TyreProblem.CHANGE_TO_SPARE, ['spare', 'stepney', 'اسٹپنی']],
  [TyreProblem.PUNCTURE, ['puncture', 'puncher', 'panchar', 'pancher', 'flat', 'پنکچر']],
  [TyreProblem.LOW_PRESSURE, ['hawa kam', 'low pressure', 'pressure', 'hawa', 'ہوا']],
];
// prettier-ignore
const MECHANIC_PROBLEMS: [MechanicProblem, string[]][] = [
  [MechanicProblem.ENGINE_WONT_START, ['start nahi', 'start nahin', 'start nai', 'gaari band', 'gari band', 'gaadi band', 'gadi band', 'car band', 'not starting', 'won t start', 'wont start', 'اسٹارٹ نہیں', 'سٹارٹ نہیں', 'گاڑی بند']],
  [MechanicProblem.OVERHEATING, ['overheat', 'garam', 'heat', 'گرم']],
  [MechanicProblem.BRAKES, ['brake', 'بریک']],
  [MechanicProblem.CLUTCH_OR_GEAR, ['clutch', 'gear', 'کلچ', 'گیئر']],
  [MechanicProblem.OIL_LEAK, ['oil', 'leak', 'لیک']],
  [MechanicProblem.ELECTRICAL, ['wire', 'wiring', 'light', 'electric', 'bijli', 'بجلی']],
  [MechanicProblem.STRANGE_NOISE, ['awaz', 'noise', 'sound', 'آواز']],
];

// Words before "ke paas" / "near" that are not part of a place name
// prettier-ignore
const NOT_PLACE = new Set([
  'main', 'mein', 'mai', 'hum', 'meri', 'mera', 'abhi', 'yahan', 'hai', 'hain', 'hoon', 'hun', 'ho',
  'gaya', 'gayi', 'gai', 'ki', 'ka', 'ke', 'se', 'aur', 'my', 'i', 'am', 'is', 'the',
  'میں', 'میری', 'میرا', 'ہم', 'ابھی', 'یہاں', 'ہے', 'ہوں', 'گیا', 'گئی', 'اور',
  // Fix: voice booking. Words that describe the PROBLEM, so a place name
  // can never contain them ("Battery dead hai G-9 mein" -> "G-9")
  'dead', 'down', 'khatam', 'kharab', 'band', 'flat', 'chahiye', 'hogaya', 'hogayi',
  'hua', 'hui', 'raha', 'rahi', 'nahi', 'please', 'hy', 'he',
  'ختم', 'خراب', 'بند', 'ہو', 'چاہیے', 'نہیں',
]);
// Every one-word service keyword: never part of a place name
const SERVICE_WORDS = new Set(
  [...Object.values(KEYWORDS), ...Object.values(URDU)]
    .flatMap(({ strong, weak }) => [...strong, ...weak])
    .filter((word) => !word.includes(' ')),
);
const VEHICLE_PART =
  /\b(tyre|tire|wheel|engine|car|bike|gaari|gari)\b|ٹائر|گاڑی/i;

// ---------- Helpers ----------

// One spelling for everything: lower case, Urdu digits -> 0-9, the Arabic
// forms of yeh / kaf -> the Urdu ones, punctuation -> spaces
export function normalise(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)) // Urdu digits
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)) // Arabic digits
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[^\p{L}\p{M}\p{N}.]+/gu, ' ') // keep letters, marks, digits, "."
    .replace(/(?<!\d)\.|\.(?!\d)/g, ' ') // keep "." only inside 2.5
    .replace(/ +/g, ' ')
    .trim();
}

// Is the word (or phrase) in the text? Short words must match exactly
// ("tel" is not "telephone"); longer ones may have an ending ("tyres").
function has(padded: string, word: string): boolean {
  return word.length < 4
    ? padded.includes(` ${word} `)
    : padded.includes(` ${word}`);
}
const hasAny = (padded: string, words: string[]) =>
  words.some((word) => has(padded, word));

// ---------- The provider ----------

// Day 6: the offline intent reader. No internet, no API key, always
// available, and it is Gemini's fallback. Simple keyword scoring: the
// service with the most points wins.
@Injectable()
export class RuleBasedIntentProvider implements AiProvider {
  detect(text: string, lang: VoiceLang): Promise<VoiceIntent> {
    return Promise.resolve(this.read(text, lang));
  }

  // Day 12: template sentences built from the light facts (offline)
  explainWarningLights(
    lights: WarningLightFact[],
  ): Promise<WarningExplanation> {
    return Promise.resolve({ text: explainByRules(lights), provider: 'rules' });
  }

  read(text: string, lang: VoiceLang): VoiceIntent {
    const norm = normalise(text);
    const padded = ` ${norm} `;

    // 1. Points per service (each keyword counts once)
    const scores = Object.values(ServiceCode)
      .map((code) => {
        const strong = [...KEYWORDS[code].strong, ...URDU[code].strong];
        const weak = [...KEYWORDS[code].weak, ...URDU[code].weak];
        const points =
          2 * strong.filter((word) => has(padded, word)).length +
          weak.filter((word) => has(padded, word)).length;
        return { code, points };
      })
      // highest first; sort() is stable, so a tie keeps the enum order
      .sort((a, b) => b.points - a.points);

    const [best, second] = scores;
    if (best.points === 0) {
      return { serviceCode: null, confidence: 0, provider: 'rules' };
    }
    const serviceCode = best.code;
    // Sure when one service has many points and the others few
    // (2 strong words for one service and none for others = 0.8)
    const confidence = Math.min(
      0.95,
      Math.round((best.points / (best.points + second.points + 1)) * 100) / 100,
    );

    const vehicleType = hasAny(padded, BIKE_WORDS)
      ? VehicleType.BIKE
      : hasAny(padded, CAR_WORDS)
        ? VehicleType.CAR
        : undefined;

    const intent: VoiceIntent = {
      serviceCode,
      confidence,
      provider: 'rules',
    };
    if (vehicleType) intent.vehicleType = vehicleType;

    if (serviceCode === ServiceCode.FUEL) {
      const litres = this.litres(norm);
      if (litres !== undefined) intent.litres = litres;
    }
    if (serviceCode === ServiceCode.TYRE) {
      const position = this.tyrePosition(padded, vehicleType);
      if (position) intent.tyrePosition = position;
      const problem = TYRE_PROBLEMS.find(([, words]) => hasAny(padded, words));
      if (problem) intent.problem = problem[0];
    }
    if (serviceCode === ServiceCode.MECHANIC) {
      const problem = MECHANIC_PROBLEMS.find(([, words]) =>
        hasAny(padded, words),
      );
      if (problem) intent.problem = problem[0];
    }
    const placeText = this.place(text, lang);
    if (placeText) intent.placeText = placeText;
    return intent;
  }

  // "3 litre", "2.5 ltr", "5l", "paanch litre", "تین لیٹر"
  private litres(norm: string): number | undefined {
    const match = LITRE_RE.exec(norm);
    if (!match) return undefined;
    const value = NUMBER_WORDS[match[1]] ?? Number(match[1]);
    return value > 0 && value <= 100 ? value : undefined;
  }

  // front + left = FRONT_LEFT ... A bike has only FRONT and REAR.
  private tyrePosition(padded: string, vehicle?: VehicleType) {
    const front = hasAny(padded, FRONT);
    const rear = hasAny(padded, REAR);
    if (front === rear) return undefined; // neither, or both (unclear)
    const left = hasAny(padded, LEFT);
    const right = hasAny(padded, RIGHT);
    if (vehicle === VehicleType.BIKE) {
      return front ? TyrePosition.FRONT : TyrePosition.REAR;
    }
    if (left === right) return undefined; // the side was not said
    if (front) return left ? TyrePosition.FRONT_LEFT : TyrePosition.FRONT_RIGHT;
    return left ? TyrePosition.REAR_LEFT : TyrePosition.REAR_RIGHT;
  }

  // Best effort: the words around "near ..." or "... ke paas".
  // The customer still drops a pin on the map; this is only a hint.
  private place(text: string, lang: VoiceLang): string | undefined {
    const tries = [
      () => this.placeAfter(text), // English: "near F-7 Markaz"
      () => this.placeBefore(text), // Urdu: "F-7 Markaz ke paas"
    ];
    if (lang === 'ur') tries.reverse();
    for (const attempt of tries) {
      const place = attempt();
      if (place) return place;
    }
    // Islamabad sector, e.g. "G-9/2" or "f7"
    const sector = /(?:^|[^a-z])([efghi])-? ?(\d{1,2})(\/\d)?(?![\d])/i.exec(
      text,
    );
    return sector
      ? `${sector[1].toUpperCase()}-${sector[2]}${sector[3] ?? ''}`
      : undefined;
  }

  private placeAfter(text: string): string | undefined {
    for (const marker of [
      'near',
      'opposite',
      'outside',
      'behind',
      'at',
      'on',
      'in',
    ]) {
      const match = new RegExp(`\\b${marker}\\s+([^,.;!?\\n]+)`, 'i').exec(
        text,
      );
      if (!match) continue;
      const place = match[1]
        .split(/\s+(?:and|please|now|right now|but)\b/i)[0]
        .replace(/^(?:the|my)\s+/i, '')
        .trim();
      if (this.isPlace(place)) return place;
    }
    return undefined;
  }

  private placeBefore(text: string): string | undefined {
    // prettier-ignore
    const markers = [
      'ke paas', 'ke pas', 'k paas', 'k pas', 'ke qareeb', 'ke kareeb',
      'ke nazdeek', 'کے پاس', 'کے قریب', 'pe', 'par', 'پر', 'mein', 'میں',
    ];
    // Clause by clause: a place name never runs across a comma or a full
    // stop ("3 litre chahiye, F-7 Markaz ke paas" -> "F-7 Markaz")
    const clauses = text
      .split(/[,;!?،۔\n]|\.(?!\d)/)
      .map((clause) => clause.split(/\s+/).filter(Boolean));
    for (const marker of markers) {
      const parts = marker.split(' ');
      for (const words of clauses) {
        for (let i = 1; i + parts.length <= words.length; i++) {
          const here = words
            .slice(i, i + parts.length)
            .join(' ')
            .toLowerCase();
          if (here !== marker) continue;
          // Fix: voice booking. Walk BACKWARDS from the marker and keep at
          // most 3 words, stopping at the first word that cannot be part of
          // a place ("hai", "dead", "meri", a service or vehicle word...).
          // "Battery dead hai G-9 mein" -> G-9, then "hai" stops the walk.
          const place = this.wordsBefore(words, i).join(' ');
          if (this.isPlace(place)) return place;
        }
      }
    }
    return undefined;
  }

  // The place words right before position i (newest first, then reversed)
  private wordsBefore(words: string[], i: number): string[] {
    const place: string[] = [];
    for (let k = i - 1; k >= 0 && place.length < 3; k--) {
      const word = words[k].toLowerCase();
      if (NOT_PLACE.has(word) || SERVICE_WORDS.has(normalise(word))) break;
      if (VEHICLE_PART.test(word)) break;
      place.unshift(words[k]);
    }
    return place;
  }

  private isPlace(place: string): boolean {
    return (
      place.length >= 2 && place.length <= 100 && !VEHICLE_PART.test(place)
    );
  }
}
