// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 6: the offline keyword rules. No internet, no mocks: plain sentences
// in English, Roman Urdu and Urdu script go in, a booking intent comes out.
import {
  MechanicProblem,
  ServiceCode,
  TyrePosition,
  TyreProblem,
  VehicleType,
} from '../common/enums';
import {
  normalise,
  RuleBasedIntentProvider,
} from './rule-based-intent.provider';

describe('RuleBasedIntentProvider', () => {
  const rules = new RuleBasedIntentProvider();
  const read = (text: string, lang: 'ur' | 'en' = 'ur') =>
    rules.read(text, lang);

  describe('which service', () => {
    it.each([
      ['Mera petrol khatam ho gaya hai', ServiceCode.FUEL],
      ['diesel chahiye', ServiceCode.FUEL],
      ['gaari mein tel nahi hai', ServiceCode.FUEL],
      ['tyre puncture ho gaya', ServiceCode.TYRE],
      ['I have a flat tire', ServiceCode.TYRE],
      ['pahiya baith gaya, panchar hai', ServiceCode.TYRE],
      ['battery down hai', ServiceCode.BATTERY],
      ['need a jump start please', ServiceCode.BATTERY],
      ['mechanic bhejo, engine garam ho raha hai', ServiceCode.MECHANIC],
      ['gaari band ho gayi, start nahi ho rahi', ServiceCode.MECHANIC],
      ['my car broke down', ServiceCode.MECHANIC],
      ['gaari ko workshop tak kheench ke le jao', ServiceCode.TOWING],
      ['I need a tow truck', ServiceCode.TOWING],
    ])('"%s" -> %s', (text, service) => {
      const intent = read(text);
      expect(intent.serviceCode).toBe(service);
      expect(intent.provider).toBe('rules');
      expect(intent.confidence).toBeGreaterThan(0);
    });

    it.each([
      ['میرا پٹرول ختم ہو گیا ہے', ServiceCode.FUEL],
      ['ٹائر پنکچر ہو گیا ہے', ServiceCode.TYRE],
      ['گاڑی کی بیٹری ڈاؤن ہے', ServiceCode.BATTERY],
      ['گاڑی بند ہو گئی، اسٹارٹ نہیں ہو رہی', ServiceCode.MECHANIC],
      ['گاڑی کھینچ کر لے جائیں', ServiceCode.TOWING],
    ])('Urdu script: "%s" -> %s', (text, service) => {
      expect(read(text).serviceCode).toBe(service);
    });

    it('a named service beats a symptom ("start nahi" + "battery" = BATTERY)', () => {
      expect(read('gaari start nahi ho rahi, shayad battery').serviceCode).toBe(
        ServiceCode.BATTERY,
      );
      // out of petrol is WHY the car stopped
      expect(read('petrol khatam, gaari band ho gayi').serviceCode).toBe(
        ServiceCode.FUEL,
      );
    });

    it('returns null with confidence 0 when nothing matches', () => {
      expect(read('assalam o alaikum, kya haal hai')).toEqual({
        serviceCode: null,
        confidence: 0,
        provider: 'rules',
      });
    });

    it('does not match a short word inside another word ("tel" in "telephone")', () => {
      expect(read('my telephone is broken', 'en').serviceCode).toBeNull();
    });

    it('is surer with more keywords, less sure when two services tie', () => {
      const one = read('petrol').confidence; // 1 strong word
      const many = read('petrol khatam, diesel bhi nahi').confidence;
      const tie = read('petrol aur battery dono').confidence;
      expect(many).toBeGreaterThan(one);
      expect(tie).toBeLessThan(one);
      expect(many).toBeLessThanOrEqual(0.95);
    });
  });

  describe('details', () => {
    it.each([
      ['3 litre petrol chahiye', 3],
      ['2.5 ltr petrol', 2.5],
      ['petrol 5l', 5],
      ['paanch litre petrol', 5],
      ['I need two liters of fuel', 2],
      ['تین لیٹر پٹرول', 3],
      ['۴ لیٹر پٹرول', 4], // Urdu digit
    ])('litres: "%s" -> %s', (text, litres) => {
      expect(read(text).litres).toBe(litres);
    });

    it('litres only for FUEL, and never a random number ("F-7", "2 bajay")', () => {
      expect(read('F-7 mein petrol khatam, 2 bajay se khara hoon').litres).toBe(
        undefined,
      );
      expect(read('3 litre wala tyre puncture').litres).toBeUndefined();
    });

    it.each([
      ['front left tyre puncture', TyrePosition.FRONT_LEFT],
      ['aage wala daen tyre flat hai', TyrePosition.FRONT_RIGHT],
      ['pichla left tyre burst', TyrePosition.REAR_LEFT],
      ['rear right tire is flat', TyrePosition.REAR_RIGHT],
    ])('tyre position: "%s" -> %s', (text, position) => {
      expect(read(text).tyrePosition).toBe(position);
    });

    it('a bike tyre is only FRONT or REAR; a car without a side gives none', () => {
      const bike = read('bike ka pichla tyre puncture');
      expect(bike.vehicleType).toBe(VehicleType.BIKE);
      expect(bike.tyrePosition).toBe(TyrePosition.REAR);
      expect(read('car ka front tyre puncture').tyrePosition).toBeUndefined();
    });

    it.each([
      ['tyre puncture ho gaya', TyreProblem.PUNCTURE],
      ['tyre burst ho gaya', TyreProblem.BURST],
      ['tyre badalna hai, stepney lagani hai', TyreProblem.CHANGE_TO_SPARE],
      ['gaari band, start nahi ho rahi', MechanicProblem.ENGINE_WONT_START],
      ['engine overheat ho raha hai', MechanicProblem.OVERHEATING],
      ['mechanic chahiye, brake kaam nahi kar rahe', MechanicProblem.BRAKES],
    ])('problem: "%s" -> %s', (text, problem) => {
      expect(read(text).problem).toBe(problem);
    });

    it('vehicle type from bike / car words', () => {
      expect(read('motorcycle ka petrol khatam').vehicleType).toBe(
        VehicleType.BIKE,
      );
      expect(read('meri gaari ka petrol khatam').vehicleType).toBe(
        VehicleType.CAR,
      );
      expect(read('petrol khatam').vehicleType).toBeUndefined();
    });

    it.each([
      [
        'petrol khatam ho gaya hai, F-7 Markaz ke paas hoon',
        'ur',
        'F-7 Markaz',
      ],
      ['main Saddar mein hoon, tyre puncture', 'ur', 'Saddar'],
      [
        'I ran out of petrol near Faisal Mosque, please hurry',
        'en',
        'Faisal Mosque',
      ],
      [
        'flat tyre in front of my house at Bahria Town phase 4',
        'en',
        'Bahria Town phase 4',
      ],
      ['G-9/2 mein petrol khatam', 'en', 'G-9/2'],
      // found by the e2e test: the place must not run across the comma
      [
        'Mera petrol khatam ho gaya hai, 3 litre chahiye, F-7 Markaz ke paas',
        'ur',
        'F-7 Markaz',
      ],
      ['میں بلیو ایریا کے پاس ہوں، پٹرول ختم', 'ur', 'بلیو ایریا'],
    ])('place: "%s" (%s) -> %s', (text, lang, place) => {
      expect(read(text, lang as 'ur' | 'en').placeText).toBe(place);
    });
  });

  // Fix: voice booking. The example sentences of the booking page, read
  // completely (service + details + place), in both language settings.
  describe('the voice panel examples (no Gemini key: these rules answer)', () => {
    it.each(['en', 'ur'] as const)(
      '"Front left tyre is flat near Faisal Mosque" (%s)',
      (lang) => {
        expect(
          read('Front left tyre is flat near Faisal Mosque', lang),
        ).toMatchObject({
          serviceCode: ServiceCode.TYRE,
          tyrePosition: TyrePosition.FRONT_LEFT,
          problem: TyreProblem.PUNCTURE,
          placeText: 'Faisal Mosque',
          provider: 'rules',
        });
      },
    );

    it.each(['en', 'ur'] as const)(
      '"Petrol khatam ho gaya hai" (%s)',
      (lang) => {
        const intent = read('Petrol khatam ho gaya hai', lang);
        expect(intent.serviceCode).toBe(ServiceCode.FUEL);
        expect(intent.confidence).toBeGreaterThanOrEqual(0.7);
        expect(intent.placeText).toBeUndefined(); // no place was said
        expect(intent.litres).toBeUndefined(); // no number was said
      },
    );

    it.each(['en', 'ur'] as const)(
      '"Battery dead hai G-9 mein" (%s)',
      (lang) => {
        // the place used to come out as "dead hai G-9"
        expect(read('Battery dead hai G-9 mein', lang)).toMatchObject({
          serviceCode: ServiceCode.BATTERY,
          placeText: 'G-9',
        });
      },
    );

    it('Urdu script: "بیٹری ڈیڈ ہے، جی نائن میں ہوں"', () => {
      expect(read('بیٹری ڈیڈ ہے، جی نائن میں ہوں').serviceCode).toBe(
        ServiceCode.BATTERY,
      );
    });

    it('a place never contains a problem or vehicle word', () => {
      expect(
        read('meri gaari Blue Area mein kharab hai, mechanic chahiye')
          .placeText,
      ).toBe('Blue Area');
      expect(read('tyre mein hawa kam hai').placeText).toBeUndefined();
    });
  });

  it('normalise(): lower case, Urdu digits, Arabic yeh/kaf, punctuation', () => {
    expect(normalise('Petrol!! ۳ لیٹر، 2.5 L.')).toBe('petrol 3 لیٹر 2.5 l');
    expect(normalise('كي')).toBe('کی');
  });

  it('detect() returns a promise, like Gemini', async () => {
    await expect(rules.detect('petrol khatam', 'ur')).resolves.toMatchObject({
      serviceCode: ServiceCode.FUEL,
    });
  });
});
