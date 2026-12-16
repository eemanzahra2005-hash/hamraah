// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 6: the Gemini provider with a mocked fetch (no internet, no key
// used), the fallback to the keyword rules, and the useFactory choice.
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import {
  MechanicProblem,
  ServiceCode,
  TyrePosition,
  TyreProblem,
} from '../common/enums';
import { AI_PROVIDER } from './ai.constants';
import { AiModule, chooseIntentProvider } from './ai.module';
import { GeminiIntentProvider, sanitiseIntent } from './gemini-intent.provider';
import type { IntentProvider } from './intent-provider.interface';
import { RuleBasedIntentProvider } from './rule-based-intent.provider';

// A Gemini answer whose text is this JSON
const geminiAnswer = (json: unknown) =>
  ({
    ok: true,
    status: 200,
    json: () =>
      Promise.resolve({
        candidates: [{ content: { parts: [{ text: JSON.stringify(json) }] } }],
      }),
  }) as Response;

const configWith = (values: Record<string, string>) =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService;

describe('GeminiIntentProvider', () => {
  const rules = new RuleBasedIntentProvider();
  let gemini: GeminiIntentProvider;
  let fetchMock: jest.SpyInstance;
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    gemini = new GeminiIntentProvider(
      configWith({ GEMINI_API_KEY: 'test-key', GEMINI_MODEL: 'gemini-test' }),
      rules,
    );
    fetchMock = jest.spyOn(global, 'fetch');
    warnSpy = jest
      .spyOn(gemini['logger'], 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('asks Gemini for strict JSON, with the key in a header (not the URL)', async () => {
    fetchMock.mockResolvedValue(
      geminiAnswer({
        serviceCode: 'FUEL',
        litres: 3,
        placeText: 'F-7 Markaz',
        confidence: 0.93,
      }),
    );

    const intent = await gemini.detect(
      'petrol khatam, teen litre, F-7 Markaz',
      'ur',
    );

    expect(intent).toEqual({
      serviceCode: ServiceCode.FUEL,
      litres: 3,
      placeText: 'F-7 Markaz',
      confidence: 0.93,
      provider: 'gemini',
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent',
    );
    expect(url).not.toContain('test-key');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'test-key',
    );
    const body = JSON.parse(init.body as string);
    expect(body.generationConfig.responseMimeType).toBe('application/json');
    expect(body.generationConfig.temperature).toBe(0);
    expect(
      body.generationConfig.responseSchema.properties.serviceCode.enum,
    ).toEqual(Object.values(ServiceCode));
    // the customer's words are sent as quoted data
    expect(body.contents[0].parts[0].text).toContain(
      '"""petrol khatam, teen litre, F-7 Markaz"""',
    );
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    [
      'HTTP 429 (quota)',
      () => Promise.resolve({ ok: false, status: 429 } as Response),
    ],
    [
      'a timeout',
      () =>
        Promise.reject(new Error('The operation was aborted due to timeout')),
    ],
    [
      'text that is not JSON',
      () =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              candidates: [
                { content: { parts: [{ text: 'Sure! It is FUEL.' }] } },
              ],
            }),
        } as Response),
    ],
    [
      'an empty answer',
      () =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ candidates: [] }),
        } as Response),
    ],
  ])('falls back to the keyword rules after %s', async (_name, answer) => {
    fetchMock.mockImplementation(answer);

    const intent = await gemini.detect('tyre puncture ho gaya', 'ur');

    expect(intent.provider).toBe('rules');
    expect(intent.serviceCode).toBe(ServiceCode.TYRE);
    expect(warnSpy).toHaveBeenCalled();
  });

  it('never calls Gemini without a key', async () => {
    const noKey = new GeminiIntentProvider(configWith({}), rules);
    jest.spyOn(noKey['logger'], 'warn').mockImplementation(() => undefined);
    const intent = await noKey.detect('battery down', 'en');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(intent).toMatchObject({ serviceCode: 'BATTERY', provider: 'rules' });
  });
});

describe('sanitiseIntent (never trust AI output)', () => {
  it('keeps valid fields that belong to the service', () => {
    expect(
      sanitiseIntent({
        serviceCode: 'TYRE',
        problem: 'PUNCTURE',
        tyrePosition: 'FRONT_LEFT',
        vehicleType: 'CAR',
        confidence: 0.876,
      }),
    ).toEqual({
      serviceCode: ServiceCode.TYRE,
      problem: TyreProblem.PUNCTURE,
      tyrePosition: TyrePosition.FRONT_LEFT,
      vehicleType: 'CAR',
      confidence: 0.88,
    });
  });

  it('drops unknown values and fields of another service', () => {
    expect(
      sanitiseIntent({
        serviceCode: 'MECHANIC',
        problem: MechanicProblem.BRAKES,
        litres: 5, // not FUEL
        tyrePosition: 'FRONT_LEFT', // not TYRE
        vehicleType: 'SPACESHIP',
        confidence: 7, // more than 1
      }),
    ).toEqual({
      serviceCode: ServiceCode.MECHANIC,
      problem: MechanicProblem.BRAKES,
      confidence: 1,
    });
    expect(
      sanitiseIntent({ serviceCode: 'FUEL', litres: -2, confidence: 0.9 }),
    ).toEqual({ serviceCode: 'FUEL', confidence: 0.9 });
  });

  it('an unknown service, or no object at all, gives null with confidence 0', () => {
    expect(sanitiseIntent({ serviceCode: 'PIZZA', confidence: 0.99 })).toEqual({
      serviceCode: null,
      confidence: 0,
    });
    expect(sanitiseIntent('FUEL')).toEqual({
      serviceCode: null,
      confidence: 0,
    });
  });
});

describe('AI_PROVIDER (useFactory)', () => {
  const rules = new RuleBasedIntentProvider();
  const gemini = new GeminiIntentProvider(configWith({}), rules);

  it('Gemini only when GEMINI_API_KEY has a value', () => {
    expect(chooseIntentProvider('abc123', gemini, rules)).toBe(gemini);
    expect(chooseIntentProvider('', gemini, rules)).toBe(rules);
    expect(chooseIntentProvider('   ', gemini, rules)).toBe(rules);
    expect(chooseIntentProvider(undefined, gemini, rules)).toBe(rules);
  });

  it('the real AiModule gives the rules when the key is empty', async () => {
    // ConfigModule with load(): its values win over .env and process.env
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ GEMINI_API_KEY: '' })],
        }),
        AiModule,
      ],
    }).compile();
    const provider = moduleRef.get<IntentProvider>(AI_PROVIDER);
    expect(provider).toBeInstanceOf(RuleBasedIntentProvider);
  });
});
