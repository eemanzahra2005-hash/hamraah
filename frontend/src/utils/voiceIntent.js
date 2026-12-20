// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Fix: voice booking. The OFFLINE copy of the backend's keyword rules
// (backend/src/ai/rule-based-intent.provider.ts).
//
// Normally "Fill the form" sends the sentence to POST /api/ai/voice-intent,
// where Gemini answers (or the same rules when there is no Gemini key or it
// fails). This file is only used when that request itself fails: no
// internet, the server is down, or too many tries (429). Then the browser
// reads the sentence with the same simple rules, so the form still fills.
//
//   parseVoiceIntent('Front left tyre is flat near Faisal Mosque', 'en')
//   -> { serviceCode: 'TYRE', tyrePosition: 'FRONT_LEFT', problem: 'PUNCTURE',
//        placeText: 'Faisal Mosque', confidence: 0.75, provider: 'offline' }
//
// Same answer shape as the backend, so the booking reducer (APPLY_VOICE)
// does not care who answered.

// ---------- Keywords ----------
// English, Roman Urdu (Urdu typed in English letters) and Urdu script.
// "strong" words name the service (2 points), "weak" ones hint at it (1).
// prettier-ignore
const KEYWORDS = {
  FUEL: {
    strong: ['petrol', 'peterol', 'diesel', 'deisel', 'fuel', 'tel', 'tail', 'پٹرول', 'پیٹرول', 'ڈیزل', 'تیل', 'فیول'],
    weak: ['khatam', 'khtm', 'tanki', 'empty tank', 'ختم', 'ٹنکی'],
  },
  TYRE: {
    strong: ['puncture', 'puncher', 'panchar', 'pancher', 'tyre', 'tire', 'پنکچر', 'ٹائر'],
    weak: ['tyer', 'pahiya', 'pahiye', 'pahia', 'wheel', 'flat', 'burst', 'پہیہ', 'پہیے', 'پھٹ'],
  },
  BATTERY: {
    strong: ['battery', 'batery', 'bettery', 'betri', 'jump start', 'jumpstart', 'بیٹری'],
    weak: ['self nahi', 'cell', 'dead', 'jump', 'سیلف'],
  },
  MECHANIC: {
    strong: ['mechanic', 'mekanic', 'mistri', 'engine', 'injan', 'overheat', 'مکینک', 'مستری', 'انجن'],
    weak: [
      'gaari band', 'gari band', 'gaadi band', 'gadi band', 'car band', 'start nahi', 'start nahin',
      'start nai', 'chal nahi', 'brake', 'clutch', 'gear', 'garam', 'awaz', 'leak', 'broke down',
      'breakdown', 'not starting', 'won t start', 'wont start',
      'گاڑی بند', 'اسٹارٹ نہیں', 'سٹارٹ نہیں', 'چل نہیں', 'بریک', 'گرم',
    ],
  },
  TOWING: {
    strong: ['tow', 'towing', 'kheench', 'khench', 'lifter', 'کھینچ', 'لفٹر', 'ٹو'],
    weak: ['accident', 'workshop tak', 'le jao', 'le jayen', 'ایکسیڈنٹ'],
  },
}
const SERVICES = Object.keys(KEYWORDS) // FUEL first: a tie keeps this order

// prettier-ignore
const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  ek: 1, aik: 1, do: 2, teen: 3, char: 4, chaar: 4, panch: 5, paanch: 5,
  chay: 6, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10,
  'ایک': 1, 'دو': 2, 'تین': 3, 'چار': 4, 'پانچ': 5, 'چھ': 6, 'سات': 7, 'آٹھ': 8, 'نو': 9, 'دس': 10,
}
const LITRE_RE = new RegExp(
  `(?:^| )(\\d+(?:\\.\\d+)?|${Object.keys(NUMBER_WORDS).join('|')}) ?(?:litres?|liters?|ltrs?|l|لیٹر)(?= |$)`,
)

// prettier-ignore
const FRONT = ['front', 'aage', 'aagay', 'agla', 'agle', 'agli', 'آگے', 'اگلا', 'اگلے']
// prettier-ignore
const REAR = ['rear', 'back', 'peeche', 'peechay', 'pichla', 'pichle', 'پیچھے', 'پچھلا', 'پچھلے']
// prettier-ignore
const LEFT = ['left', 'baen', 'bayen', 'baayen', 'ulta', 'بائیں', 'الٹا']
// prettier-ignore
const RIGHT = ['right', 'daen', 'dayen', 'daayen', 'seedha', 'sidha', 'دائیں', 'سیدھا']
// prettier-ignore
const BIKE_WORDS = ['bike', 'motorbike', 'motorcycle', 'motor cycle', 'scooty', 'بائیک', 'موٹر سائیکل', 'موٹرسائیکل']
// prettier-ignore
const CAR_WORDS = ['car', 'gaari', 'gari', 'gaadi', 'gadi', 'گاڑی', 'کار']

// First match wins (most specific first)
// prettier-ignore
const TYRE_PROBLEMS = [
  ['BURST', ['burst', 'phat', 'phatt', 'پھٹ']],
  ['CHANGE_TO_SPARE', ['spare', 'stepney', 'اسٹپنی']],
  ['PUNCTURE', ['puncture', 'puncher', 'panchar', 'pancher', 'flat', 'پنکچر']],
  ['LOW_PRESSURE', ['hawa kam', 'low pressure', 'pressure', 'hawa', 'ہوا']],
]
// prettier-ignore
const MECHANIC_PROBLEMS = [
  ['ENGINE_WONT_START', ['start nahi', 'start nahin', 'start nai', 'gaari band', 'gari band', 'gaadi band', 'gadi band', 'car band', 'not starting', 'won t start', 'wont start', 'اسٹارٹ نہیں', 'سٹارٹ نہیں', 'گاڑی بند']],
  ['OVERHEATING', ['overheat', 'garam', 'heat', 'گرم']],
  ['BRAKES', ['brake', 'بریک']],
  ['CLUTCH_OR_GEAR', ['clutch', 'gear', 'کلچ', 'گیئر']],
  ['OIL_LEAK', ['oil', 'leak', 'لیک']],
  ['ELECTRICAL', ['wire', 'wiring', 'light', 'electric', 'bijli', 'بجلی']],
  ['STRANGE_NOISE', ['awaz', 'noise', 'sound', 'آواز']],
]

// Words that can never be part of a place name (pronouns, verbs, problems)
// prettier-ignore
const NOT_PLACE = new Set([
  'main', 'mein', 'mai', 'hum', 'meri', 'mera', 'abhi', 'yahan', 'hai', 'hain', 'hoon', 'hun', 'ho',
  'gaya', 'gayi', 'gai', 'ki', 'ka', 'ke', 'se', 'aur', 'my', 'i', 'am', 'is', 'the',
  'dead', 'down', 'khatam', 'kharab', 'band', 'flat', 'chahiye', 'hogaya', 'hogayi',
  'hua', 'hui', 'raha', 'rahi', 'nahi', 'please', 'hy', 'he',
  'میں', 'میری', 'میرا', 'ہم', 'ابھی', 'یہاں', 'ہے', 'ہوں', 'گیا', 'گئی', 'اور',
  'ختم', 'خراب', 'بند', 'ہو', 'چاہیے', 'نہیں',
])
const SERVICE_WORDS = new Set(
  Object.values(KEYWORDS)
    .flatMap(({ strong, weak }) => [...strong, ...weak])
    .filter((word) => !word.includes(' ')),
)
const VEHICLE_PART = /\b(tyre|tire|wheel|engine|car|bike|gaari|gari)\b|ٹائر|گاڑی/i

// ---------- Helpers ----------

// One spelling for everything: lower case, Urdu/Arabic digits -> 0-9, the
// Arabic yeh/kaf -> the Urdu ones, punctuation -> spaces
export function normalise(text) {
  return String(text)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[^\p{L}\p{M}\p{N}.]+/gu, ' ')
    .replace(/(?<!\d)\.|\.(?!\d)/g, ' ')
    .replace(/ +/g, ' ')
    .trim()
}

// Short words must match exactly ("tel" is not "telephone"); longer ones
// may have an ending ("tyres")
const has = (padded, word) => (word.length < 4 ? padded.includes(` ${word} `) : padded.includes(` ${word}`))
const hasAny = (padded, words) => words.some((word) => has(padded, word))
const isPlace = (place) => place.length >= 2 && place.length <= 100 && !VEHICLE_PART.test(place)

// ---------- The parser ----------

export function parseVoiceIntent(text, lang = 'en') {
  const norm = normalise(text ?? '')
  const padded = ` ${norm} `

  // 1. Points per service; the most points wins
  const scores = SERVICES.map((code) => {
    const { strong, weak } = KEYWORDS[code]
    const points =
      2 * strong.filter((word) => has(padded, word)).length + weak.filter((word) => has(padded, word)).length
    return { code, points }
  }).sort((a, b) => b.points - a.points)

  const [best, second] = scores
  if (best.points === 0) return { serviceCode: null, confidence: 0, provider: 'offline' }

  const intent = {
    serviceCode: best.code,
    // 2 strong words for one service and none for others = 0.8
    confidence: Math.min(0.95, Math.round((best.points / (best.points + second.points + 1)) * 100) / 100),
    provider: 'offline',
  }

  const vehicleType = hasAny(padded, BIKE_WORDS) ? 'BIKE' : hasAny(padded, CAR_WORDS) ? 'CAR' : undefined
  if (vehicleType) intent.vehicleType = vehicleType

  if (best.code === 'FUEL') {
    const match = LITRE_RE.exec(norm)
    const litres = match ? (NUMBER_WORDS[match[1]] ?? Number(match[1])) : undefined
    if (litres > 0 && litres <= 100) intent.litres = litres
  }
  if (best.code === 'TYRE') {
    const position = tyrePosition(padded, vehicleType)
    if (position) intent.tyrePosition = position
    const problem = TYRE_PROBLEMS.find(([, words]) => hasAny(padded, words))
    if (problem) intent.problem = problem[0]
  }
  if (best.code === 'MECHANIC') {
    const problem = MECHANIC_PROBLEMS.find(([, words]) => hasAny(padded, words))
    if (problem) intent.problem = problem[0]
  }
  const placeText = findPlace(text ?? '', lang)
  if (placeText) intent.placeText = placeText
  return intent
}

// front + left = FRONT_LEFT. A bike has only FRONT and REAR.
function tyrePosition(padded, vehicle) {
  const front = hasAny(padded, FRONT)
  const rear = hasAny(padded, REAR)
  if (front === rear) return undefined // neither, or both (unclear)
  if (vehicle === 'BIKE') return front ? 'FRONT' : 'REAR'
  const left = hasAny(padded, LEFT)
  const right = hasAny(padded, RIGHT)
  if (left === right) return undefined
  if (front) return left ? 'FRONT_LEFT' : 'FRONT_RIGHT'
  return left ? 'REAR_LEFT' : 'REAR_RIGHT'
}

// English puts the place AFTER a word ("near F-7 Markaz"), Urdu BEFORE one
// ("F-7 Markaz ke paas"). Urdu is tried first when the language is Urdu.
function findPlace(text, lang) {
  const tries = lang === 'ur' ? [placeBefore, placeAfter] : [placeAfter, placeBefore]
  for (const attempt of tries) {
    const place = attempt(text)
    if (place) return place
  }
  // An Islamabad sector, e.g. "G-9/2" or "f7"
  const sector = /(?:^|[^a-z])([efghi])-? ?(\d{1,2})(\/\d)?(?!\d)/i.exec(text)
  return sector ? `${sector[1].toUpperCase()}-${sector[2]}${sector[3] ?? ''}` : undefined
}

function placeAfter(text) {
  for (const marker of ['near', 'opposite', 'outside', 'behind', 'at', 'on', 'in']) {
    const match = new RegExp(`\\b${marker}\\s+([^,.;!?\\n]+)`, 'i').exec(text)
    if (!match) continue
    const place = match[1]
      .split(/\s+(?:and|please|now|right now|but)\b/i)[0]
      .replace(/^(?:the|my)\s+/i, '')
      .trim()
    if (isPlace(place)) return place
  }
  return undefined
}

// prettier-ignore
const BEFORE_MARKERS = ['ke paas', 'ke pas', 'k paas', 'k pas', 'ke qareeb', 'ke kareeb', 'ke nazdeek', 'کے پاس', 'کے قریب', 'pe', 'par', 'پر', 'mein', 'میں']

function placeBefore(text) {
  // Clause by clause: a place never runs across a comma or a full stop
  const clauses = text.split(/[,;!?،۔\n]|\.(?!\d)/).map((clause) => clause.split(/\s+/).filter(Boolean))
  for (const marker of BEFORE_MARKERS) {
    const parts = marker.split(' ')
    for (const words of clauses) {
      for (let i = 1; i + parts.length <= words.length; i += 1) {
        if (
          words
            .slice(i, i + parts.length)
            .join(' ')
            .toLowerCase() !== marker
        )
          continue
        // Walk BACKWARDS from the marker, at most 3 words, and stop at the
        // first word that cannot be part of a place ("hai", "dead", "meri")
        const place = []
        for (let k = i - 1; k >= 0 && place.length < 3; k -= 1) {
          const word = words[k].toLowerCase()
          if (NOT_PLACE.has(word) || SERVICE_WORDS.has(normalise(word)) || VEHICLE_PART.test(word)) break
          place.unshift(words[k])
        }
        const joined = place.join(' ')
        if (isPlace(joined)) return joined
      }
    }
  }
  return undefined
}
