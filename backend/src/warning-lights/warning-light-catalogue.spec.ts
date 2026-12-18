// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 12: the knowledge file and how model class names are matched to it.
import { ServiceCode, WarningSeverity } from '../common/enums';
import {
  checkWarningLight,
  normaliseClassName,
  WarningLightCatalogue,
  WarningLightInfo,
} from './warning-light-catalogue';

describe('WarningLightCatalogue', () => {
  const catalogue = new WarningLightCatalogue(); // reads the real JSON file
  const keyOf = (className: string) => catalogue.match(className)?.key ?? null;

  it('loads the 13 common lights from data/warning-lights.json, all valid', () => {
    const keys = catalogue.all().map((light) => light.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        'CHECK_ENGINE',
        'BATTERY',
        'OIL_PRESSURE',
        'COOLANT_TEMPERATURE',
        'BRAKE',
        'ABS',
        'AIRBAG',
        'TYRE_PRESSURE',
        'LOW_FUEL',
        'POWER_STEERING',
        'TRACTION_CONTROL',
        'SEATBELT',
        'DOOR_OPEN',
      ]),
    );
    expect(new Set(keys).size).toBe(keys.length); // no key twice
    for (const light of catalogue.all()) {
      expect(light.whatToDo.length).toBeGreaterThan(0);
    }
    expect(catalogue.unknown.severity).toBe(WarningSeverity.SERVICE_SOON);
  });

  it('normaliseClassName: underscores, dashes and camelCase become words', () => {
    expect(normaliseClassName('Low_Tire-Pressure')).toBe('low tire pressure');
    expect(normaliseClassName('checkEngine')).toBe('check engine');
    expect(normaliseClassName(' SRS-Airbag ')).toBe('srs airbag');
  });

  it.each([
    ['check_engine', 'CHECK_ENGINE'],
    ['Check Engine', 'CHECK_ENGINE'],
    ['Engine Malfunction', 'CHECK_ENGINE'],
    ['Charging System Issue', 'BATTERY'],
    ['battery', 'BATTERY'],
    ['Low Oil Pressure', 'OIL_PRESSURE'],
    ['Low Engine Oil Warning Light', 'OIL_PRESSURE'],
    ['Engine Overheating Warning Light', 'COOLANT_TEMPERATURE'],
    ['coolant_temp', 'COOLANT_TEMPERATURE'],
    ['Braking System Issue', 'BRAKE'],
    ['parking-brake', 'BRAKE'],
    ['Anti Lock Braking System', 'ABS'],
    ['ABS', 'ABS'],
    ['SRS-Airbag', 'AIRBAG'],
    ['Low Tire Pressure Warning Light', 'TYRE_PRESSURE'],
    ['tpms', 'TYRE_PRESSURE'],
    ['low_fuel', 'LOW_FUEL'],
    ['Power Steering Warning', 'POWER_STEERING'],
    ['Electronic Stability Problem -ESP-', 'TRACTION_CONTROL'],
    ['Traction Control', 'TRACTION_CONTROL'],
    ['Seatbelt', 'SEATBELT'],
    ['Door Ajar', 'DOOR_OPEN'],
  ])('"%s" -> %s (the longest matching alias wins)', (className, key) => {
    expect(keyOf(className)).toBe(key);
  });

  it('an unknown symbol gives null (the service then uses the safe default)', () => {
    expect(keyOf('Master warning light')).toBeNull();
    expect(keyOf('washer fluid')).toBeNull();
    // whole words only: "absorber" must not match "abs"
    expect(keyOf('shock absorber')).toBeNull();
  });

  describe('checkWarningLight (the start-up check of the JSON)', () => {
    const valid: WarningLightInfo = {
      key: 'TEST',
      name: 'Test',
      aliases: [],
      severity: WarningSeverity.INFO,
      meaning: 'A test light.',
      whatToDo: ['Nothing.'],
      service: { code: ServiceCode.MECHANIC, details: { problem: 'BRAKES' } },
    };

    it('accepts a valid entry and one without a service', () => {
      expect(() => checkWarningLight(valid)).not.toThrow();
      expect(() =>
        checkWarningLight({ ...valid, service: null }),
      ).not.toThrow();
    });

    it('refuses a typo in the severity, the service or its booking details', () => {
      expect(() =>
        checkWarningLight({
          ...valid,
          severity: 'STOP' as WarningSeverity,
        }),
      ).toThrow('unknown severity "STOP"');
      expect(() =>
        checkWarningLight({
          ...valid,
          service: { code: 'CARWASH' as ServiceCode, details: {} },
        }),
      ).toThrow('unknown service "CARWASH"');
      expect(() =>
        checkWarningLight({
          ...valid,
          service: { code: ServiceCode.TYRE, details: { problem: 'BRAKES' } },
        }),
      ).toThrow('wrong booking details for TYRE');
      expect(() => checkWarningLight({ ...valid, meaning: '' })).toThrow(
        'key, name and meaning are required',
      );
    });
  });
});
