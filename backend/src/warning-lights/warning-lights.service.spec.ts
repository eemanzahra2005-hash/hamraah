// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 12: WarningLightsService with a MOCKED ML_SERVICE (no Python, no
// model): the detections are merged with the JSON knowledge, explained by
// the offline rules and saved; a down detector becomes a friendly 503.
import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AI_PROVIDER } from '../ai/ai.constants';
import { RuleBasedIntentProvider } from '../ai/rule-based-intent.provider';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Role, ServiceCode, WarningSeverity } from '../common/enums';
import { WarningScan } from './entities/warning-scan.entity';
import { DETECTOR_MESSAGES, ML_SERVICE } from './ml.constants';
import type { MlDetection, MlService } from './ml-service.interface';
import { WarningLightCatalogue } from './warning-light-catalogue';
import { WarningLightsService } from './warning-lights.service';

const customer: AuthUser = {
  id: 'customer-1',
  name: 'Ayesha Khan',
  email: 'ayesha@hamraah.pk',
  role: Role.CUSTOMER,
};
const photo = {
  buffer: Buffer.from('fake'),
  mimetype: 'image/jpeg',
} as Express.Multer.File;

const box = (x: number) => ({ x1: x, y1: 10, x2: x + 40, y2: 50 });
const found = (...detections: MlDetection[]) => ({
  status: 'OK' as const,
  prediction: {
    detections,
    image: { width: 800, height: 600 },
    model: 'warning_lights.onnx',
  },
});

describe('WarningLightsService', () => {
  let service: WarningLightsService;
  // Plain jest.fn()s (not methods of an object), so expect(predict) is
  // not an "unbound method"
  let predict: jest.MockedFunction<MlService['predict']>;
  let health: jest.MockedFunction<MlService['health']>;
  let scans: { create: jest.Mock; save: jest.Mock; findAndCount: jest.Mock };

  beforeEach(async () => {
    predict = jest.fn();
    health = jest.fn();
    const ml: MlService = { predict, health };
    scans = {
      create: jest.fn((row: Partial<WarningScan>) => row),
      save: jest.fn((row: Partial<WarningScan>) =>
        Promise.resolve({
          ...row,
          id: 'scan-1',
          createdAt: new Date('2026-12-18T10:00:00Z'),
        }),
      ),
      findAndCount: jest.fn(),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        WarningLightsService,
        WarningLightCatalogue, // the real JSON knowledge
        // Custom providers with tokens: fakes instead of Python and Gemini
        { provide: ML_SERVICE, useValue: ml },
        { provide: AI_PROVIDER, useClass: RuleBasedIntentProvider },
        { provide: getRepositoryToken(WarningScan), useValue: scans },
      ],
    }).compile();
    service = moduleRef.get(WarningLightsService);
  });

  it('merges the detections with the knowledge, worst light first, and saves the scan', async () => {
    predict.mockResolvedValue(
      found(
        { class: 'low_fuel', confidence: 0.95, box: box(0) },
        { class: 'Engine Overheating', confidence: 0.81, box: box(100) },
        { class: 'check_engine', confidence: 0.7, box: box(200) },
      ),
    );

    const result = await service.scan(customer, photo);

    expect(predict).toHaveBeenCalledWith(photo.buffer, 'image/jpeg');
    expect(result.lights.map((light) => light.key)).toEqual([
      'COOLANT_TEMPERATURE', // STOP_NOW
      'CHECK_ENGINE', // SERVICE_SOON
      'LOW_FUEL', // INFO
    ]);
    expect(result.severity).toBe(WarningSeverity.STOP_NOW);
    expect(result.lights[0]).toMatchObject({
      name: 'Engine temperature',
      known: true,
      confidence: 0.81,
      classes: ['Engine Overheating'],
      service: { code: 'MECHANIC', details: { problem: 'OVERHEATING' } },
    });
    expect(result.lights[0].whatToDo.length).toBeGreaterThan(0);
    // the boxes stay in the model's order, each with its light
    expect(result.detections.map((d) => [d.key, d.box.x1])).toEqual([
      ['LOW_FUEL', 0],
      ['COOLANT_TEMPERATURE', 100],
      ['CHECK_ENGINE', 200],
    ]);
    // the most urgent light's service, with the notes the booking form needs
    expect(result.suggestedService).toEqual({
      code: ServiceCode.MECHANIC,
      details: {
        problem: 'OVERHEATING',
        notes:
          'Dashboard warning lights (photo scan): Engine temperature, Check engine',
      },
      lightKey: 'COOLANT_TEMPERATURE',
      lightName: 'Engine temperature',
    });
    expect(result.explanation.provider).toBe('rules');
    expect(result.explanation.text).toMatch(/^We found 3 warning lights/);
    expect(result.explanation.text).toContain('Stop as soon as it is safe');

    expect(scans.save).toHaveBeenCalledWith(
      expect.objectContaining({
        customerId: 'customer-1',
        severity: WarningSeverity.STOP_NOW,
        suggestedService: ServiceCode.MECHANIC,
        explanationProvider: 'rules',
        imageWidth: 800,
        imageHeight: 600,
      }),
    );
    expect(result).toMatchObject({
      id: 'scan-1',
      image: { width: 800, height: 600 },
    });
  });

  it('the same light found twice = one card with the best confidence', async () => {
    predict.mockResolvedValue(
      found(
        { class: 'ABS', confidence: 0.6, box: box(0) },
        { class: 'Anti Lock Braking System', confidence: 0.9, box: box(300) },
      ),
    );
    const result = await service.scan(customer, photo);
    expect(result.detections).toHaveLength(2); // two boxes on the photo
    expect(result.lights).toHaveLength(1); // one card
    expect(result.lights[0]).toMatchObject({
      key: 'ABS',
      confidence: 0.9,
      classes: ['ABS', 'Anti Lock Braking System'],
    });
  });

  it('an unknown class gets the safe default advice (SERVICE_SOON, a mechanic)', async () => {
    predict.mockResolvedValue(
      found({ class: 'Glow plug', confidence: 0.77, box: box(0) }),
    );
    const result = await service.scan(customer, photo);
    expect(result.lights[0]).toMatchObject({
      key: 'UNKNOWN',
      known: false,
      severity: WarningSeverity.SERVICE_SOON,
      classes: ['Glow plug'],
    });
    expect(result.suggestedService?.code).toBe(ServiceCode.MECHANIC);
  });

  it('Day 12B: the digits 0-9 of the speedometer are dropped, never shown or saved', async () => {
    predict.mockResolvedValue(
      found(
        { class: '9', confidence: 0.94, box: box(0) },
        { class: 'Master warning light', confidence: 0.81, box: box(100) },
        { class: '3', confidence: 0.57, box: box(200) },
      ),
    );
    const result = await service.scan(customer, photo);
    expect(result.detections.map((d) => d.class)).toEqual([
      'Master warning light',
    ]);
    expect(result.lights).toHaveLength(1);
    expect(result.lights[0]).toMatchObject({
      key: 'MASTER_WARNING',
      known: true,
    });
    const saved = scans.create.mock.calls[0][0] as Partial<WarningScan>;
    expect(saved.detections).toHaveLength(1);
  });

  it('Day 12B: only digits on the photo = "no warning lights found"', async () => {
    predict.mockResolvedValue(
      found({ class: '7', confidence: 0.9, box: box(0) }),
    );
    const result = await service.scan(customer, photo);
    expect(result).toMatchObject({
      severity: null,
      lights: [],
      detections: [],
    });
  });

  it('a light with nothing to book (seat belt) gives no suggestion', async () => {
    predict.mockResolvedValue(
      found({ class: 'seatbelt', confidence: 0.88, box: box(0) }),
    );
    const result = await service.scan(customer, photo);
    expect(result.severity).toBe(WarningSeverity.INFO);
    expect(result.suggestedService).toBeNull();
  });

  it('a tyre light suggests TYRE with LOW_PRESSURE (no notes needed)', async () => {
    predict.mockResolvedValue(
      found({ class: 'Low Tire Pressure', confidence: 0.9, box: box(0) }),
    );
    const result = await service.scan(customer, photo);
    expect(result.suggestedService).toEqual({
      code: ServiceCode.TYRE,
      details: { problem: 'LOW_PRESSURE' },
      lightKey: 'TYRE_PRESSURE',
      lightName: 'Tyre pressure',
    });
  });

  it('nothing found: no severity, no service, still saved', async () => {
    predict.mockResolvedValue(found());
    const result = await service.scan(customer, photo);
    expect(result).toMatchObject({
      severity: null,
      lights: [],
      detections: [],
      suggestedService: null,
      explanation: {
        text: 'No warning lights were found on this photo.',
        provider: 'rules',
      },
    });
    expect(scans.save).toHaveBeenCalledTimes(1);
  });

  it('model not trained / detector down -> 503 with a friendly message, nothing saved', async () => {
    predict.mockResolvedValueOnce({
      status: 'MODEL_NOT_TRAINED',
      message: DETECTOR_MESSAGES.MODEL_NOT_TRAINED,
    });
    await expect(service.scan(customer, photo)).rejects.toThrow(
      new ServiceUnavailableException(DETECTOR_MESSAGES.MODEL_NOT_TRAINED),
    );
    predict.mockResolvedValueOnce({
      status: 'UNAVAILABLE',
      message: DETECTOR_MESSAGES.UNAVAILABLE,
    });
    await expect(service.scan(customer, photo)).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(scans.save).not.toHaveBeenCalled();
  });

  it('a photo the ML service cannot read -> 400', async () => {
    predict.mockResolvedValue({
      status: 'BAD_IMAGE',
      message: 'The photo is damaged and cannot be read',
    });
    await expect(service.scan(customer, photo)).rejects.toThrow(
      new BadRequestException('The photo is damaged and cannot be read'),
    );
  });

  it('history: only my scans, newest first, paginated', async () => {
    scans.findAndCount.mockResolvedValue([
      [
        {
          id: 'scan-1',
          createdAt: new Date(),
          severity: WarningSeverity.INFO,
          suggestedService: ServiceCode.FUEL,
          explanation: 'The Low fuel light is on.',
          explanationProvider: 'rules',
          detections: [],
          imageWidth: 800,
          imageHeight: 600,
          customerId: 'customer-1',
        },
      ],
      21,
    ]);
    const page = await service.history(customer, { page: 2, limit: 10 });
    expect(scans.findAndCount).toHaveBeenCalledWith({
      where: { customerId: 'customer-1' },
      order: { createdAt: 'DESC' },
      skip: 10,
      take: 10,
    });
    expect(page.meta).toEqual({ total: 21, page: 2, limit: 10, totalPages: 3 });
    expect(page.data[0]).toMatchObject({
      id: 'scan-1',
      image: { width: 800, height: 600 },
    });
    expect(page.data[0]).not.toHaveProperty('customerId');
  });

  it('status adds how many lights we can explain; the guide hides the aliases', async () => {
    health.mockResolvedValue({
      status: 'MODEL_NOT_TRAINED',
      message: DETECTOR_MESSAGES.MODEL_NOT_TRAINED,
      classes: [],
    });
    expect(await service.status()).toMatchObject({
      status: 'MODEL_NOT_TRAINED',
      knownLights: 14,
    });

    const guide = service.guide();
    expect(guide).toHaveLength(14);
    expect(guide[0].severity).toBe(WarningSeverity.STOP_NOW); // worst first
    expect(guide.at(-1)?.severity).toBe(WarningSeverity.INFO);
    expect(guide[0]).not.toHaveProperty('aliases');
  });

  it('Day 12B: the status of a READY model lists its lights without the digits', async () => {
    health.mockResolvedValue({
      status: 'READY',
      message: 'Ready',
      classes: ['0', '1', '9', 'ABS', 'Check Engine'],
    });
    expect(await service.status()).toMatchObject({
      status: 'READY',
      classes: ['ABS', 'Check Engine'],
    });
  });
});
