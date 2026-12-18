// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 12: the short explanation of a scan: the offline rules, Gemini with a
// mocked fetch, and the safety check of Gemini's text.
import { ConfigService } from '@nestjs/config';
import { WarningSeverity } from '../common/enums';
import { GeminiIntentProvider } from './gemini-intent.provider';
import type { WarningLightFact } from './intent-provider.interface';
import { RuleBasedIntentProvider } from './rule-based-intent.provider';
import {
  cleanGeminiExplanation,
  explainByRules,
  MAX_EXPLANATION_LENGTH,
} from './warning-explanation';

const temperature: WarningLightFact = {
  name: 'Engine temperature',
  severity: WarningSeverity.STOP_NOW,
  meaning: 'The engine is overheating: the coolant is too hot or too low.',
  whatToDo: ['Switch the AC off and the heater on full, then stop safely.'],
};
const fuel: WarningLightFact = {
  name: 'Low fuel',
  severity: WarningSeverity.INFO,
  meaning: 'The fuel tank is almost empty.',
  whatToDo: ['Drive to the nearest petrol pump.'],
};

describe('explainByRules', () => {
  it('one light: what it means, what the severity means, the first step', () => {
    expect(explainByRules([fuel])).toBe(
      'The Low fuel light is on: the fuel tank is almost empty. This is a reminder, not a fault. First: drive to the nearest petrol pump.',
    );
  });

  it('several lights: the most urgent first, the others named', () => {
    const text = explainByRules([fuel, temperature]);
    expect(text).toMatch(
      /^We found 2 warning lights\. The most urgent is the Engine temperature light: the engine is overheating/,
    );
    expect(text).toContain('Stop as soon as it is safe and do not drive on.');
    expect(text).toMatch(/Also on: Low fuel\.$/);
  });

  it('no light at all', () => {
    expect(explainByRules([])).toBe(
      'No warning lights were found on this photo.',
    );
  });
});

describe('cleanGeminiExplanation (never trust AI output)', () => {
  it('removes markdown and extra spaces', () => {
    expect(
      cleanGeminiExplanation(
        '**Stop now!**\n\n Your engine is *overheating*.',
        [temperature],
      ),
    ).toBe('Stop now! Your engine is overheating.');
  });

  it('refuses a text that does not tell the driver to stop for a STOP_NOW light', () => {
    expect(() =>
      cleanGeminiExplanation('Your engine is a bit warm, keep driving.', [
        temperature,
      ]),
    ).toThrow('did not say to stop');
    // without a STOP_NOW light, "stop" is not required
    expect(
      cleanGeminiExplanation('Your fuel is low, fill up at the next pump.', [
        fuel,
      ]),
    ).toBe('Your fuel is low, fill up at the next pump.');
  });

  it('cuts a long text at a full sentence and refuses an empty one', () => {
    const long = 'Please pull over and stop the car now. '.repeat(40);
    const text = cleanGeminiExplanation(long, [temperature]);
    expect(text.length).toBeLessThanOrEqual(MAX_EXPLANATION_LENGTH);
    expect(text.endsWith('now.')).toBe(true);
    expect(() => cleanGeminiExplanation('  ', [fuel])).toThrow('empty');
  });
});

describe('explainWarningLights (AI_PROVIDER)', () => {
  const rules = new RuleBasedIntentProvider();
  const gemini = new GeminiIntentProvider(
    {
      get: (key: string) => (key === 'GEMINI_API_KEY' ? 'test-key' : undefined),
    } as unknown as ConfigService,
    rules,
  );
  let fetchMock: jest.SpyInstance;
  const geminiSays = (text: string) =>
    ({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({ candidates: [{ content: { parts: [{ text }] } }] }),
    }) as Response;

  beforeEach(() => {
    fetchMock = jest.spyOn(global, 'fetch');
    jest.spyOn(gemini['logger'], 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('the rules provider answers offline', async () => {
    expect(await rules.explainWarningLights([fuel])).toEqual({
      text: explainByRules([fuel]),
      provider: 'rules',
    });
  });

  it('Gemini gets ONLY the light facts (worst first) and its text is used', async () => {
    fetchMock.mockResolvedValue(
      geminiSays(
        'Your engine is overheating, so stop safely now. Your fuel is also low.',
      ),
    );
    const result = await gemini.explainWarningLights([fuel, temperature]);

    expect(result).toEqual({
      text: 'Your engine is overheating, so stop safely now. Your fuel is also low.',
      provider: 'gemini',
    });
    const body = JSON.parse(
      (fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string,
    );
    const sent = JSON.parse(body.contents[0].parts[0].text);
    expect(sent.map((light: WarningLightFact) => light.name)).toEqual([
      'Engine temperature',
      'Low fuel',
    ]);
  });

  it('falls back to the rules if Gemini fails or gives an unsafe text', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 429 } as Response);
    expect((await gemini.explainWarningLights([temperature])).provider).toBe(
      'rules',
    );

    fetchMock.mockResolvedValueOnce(
      geminiSays('It is fine, just keep driving to work.'),
    );
    expect(await gemini.explainWarningLights([temperature])).toEqual({
      text: explainByRules([temperature]),
      provider: 'rules',
    });
  });

  it('no lights: Gemini is not called', async () => {
    await gemini.explainWarningLights([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
