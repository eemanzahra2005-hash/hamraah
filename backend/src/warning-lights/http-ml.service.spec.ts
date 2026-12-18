// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 12: the HTTP client of the Python ML service, with a mocked fetch
// (no Python, no network), and the fallback when it is down.
import { ConfigService } from '@nestjs/config';
import { HttpMlService, sanitisePrediction } from './http-ml.service';
import { chooseMlService } from './warning-lights.module';
import { DETECTOR_MESSAGES } from './ml.constants';
import { UnavailableMlService } from './unavailable-ml.service';

const configWith = (values: Record<string, string>) =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService;

const answer = (status: number, body: unknown) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

const prediction = {
  detections: [
    {
      class: 'check_engine',
      classId: 0,
      confidence: 0.9123456,
      box: { x1: 10, y1: 20, x2: 110, y2: 120 },
    },
  ],
  image: { width: 1280, height: 720 },
  model: 'warning_lights.onnx',
  inferenceMs: 42,
};

describe('HttpMlService', () => {
  const photo = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
  let ml: HttpMlService;
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    // the trailing slash is removed: no "//predict"
    ml = new HttpMlService(
      configWith({ ML_SERVICE_URL: ' http://ml.local:8000/ ' }),
      new UnavailableMlService(),
    );
    fetchMock = jest.spyOn(global, 'fetch');
    jest.spyOn(ml['logger'], 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('POSTs the photo as multipart field "file" and returns the checked prediction', async () => {
    fetchMock.mockResolvedValue(answer(200, prediction));

    const result = await ml.predict(photo, 'image/jpeg');

    expect(result).toEqual({
      status: 'OK',
      prediction: {
        detections: [
          {
            class: 'check_engine',
            confidence: 0.9123, // rounded to 4 digits
            box: { x1: 10, y1: 20, x2: 110, y2: 120 },
          },
        ],
        image: { width: 1280, height: 720 },
        model: 'warning_lights.onnx',
      },
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://ml.local:8000/predict');
    expect(init.method).toBe('POST');
    const file = (init.body as FormData).get('file') as Blob;
    expect(file.type).toBe('image/jpeg');
    expect(file.size).toBe(photo.length);
    expect(init.signal).toBeInstanceOf(AbortSignal); // has a timeout
  });

  it('503 from the ML service = the model is not trained yet', async () => {
    fetchMock.mockResolvedValue(
      answer(503, { detail: 'Model not trained yet' }),
    );
    expect(await ml.predict(photo, 'image/png')).toEqual({
      status: 'MODEL_NOT_TRAINED',
      message: DETECTOR_MESSAGES.MODEL_NOT_TRAINED,
    });
  });

  it('415 / 400 = the photo could not be read (BAD_IMAGE, with its reason)', async () => {
    fetchMock.mockResolvedValue(
      answer(400, { detail: 'The photo is damaged and cannot be read' }),
    );
    expect(await ml.predict(photo, 'image/png')).toEqual({
      status: 'BAD_IMAGE',
      message: 'The photo is damaged and cannot be read',
    });
  });

  it('service down, a 500 or nonsense JSON -> the fallback: "unavailable"', async () => {
    const unavailable = {
      status: 'UNAVAILABLE',
      message: DETECTOR_MESSAGES.UNAVAILABLE,
    };
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    expect(await ml.predict(photo, 'image/png')).toEqual(unavailable);

    fetchMock.mockResolvedValueOnce(answer(500, {}));
    expect(await ml.predict(photo, 'image/png')).toEqual(unavailable);

    fetchMock.mockResolvedValueOnce(answer(200, { hello: 'world' }));
    expect(await ml.predict(photo, 'image/png')).toEqual(unavailable);
  });

  it('health: READY with the classes, MODEL_NOT_TRAINED, or UNAVAILABLE when down', async () => {
    fetchMock.mockResolvedValueOnce(
      answer(200, { modelLoaded: true, classes: ['abs', 7, 'airbag'] }),
    );
    expect(await ml.health()).toEqual({
      status: 'READY',
      message: 'Ready',
      classes: ['abs', 'airbag'], // the number is dropped
    });
    expect(fetchMock.mock.calls[0][0]).toBe('http://ml.local:8000/health');

    fetchMock.mockResolvedValueOnce(answer(200, { modelLoaded: false }));
    expect((await ml.health()).status).toBe('MODEL_NOT_TRAINED');

    fetchMock.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    expect((await ml.health()).status).toBe('UNAVAILABLE');
  });
});

describe('sanitisePrediction (never trust another service)', () => {
  it('drops broken rows, clamps boxes into the photo and confidence into 0..1', () => {
    const clean = sanitisePrediction({
      image: { width: 100, height: 50 },
      detections: [
        {
          class: ' abs ',
          confidence: 1.7,
          box: { x1: 90, y1: -5, x2: 120, y2: 40 },
        },
        { class: '', confidence: 0.5, box: { x1: 0, y1: 0, x2: 1, y2: 1 } },
        {
          class: 'brake',
          confidence: 'high',
          box: { x1: 0, y1: 0, x2: 1, y2: 1 },
        },
        {
          class: 'oil',
          confidence: 0.4,
          box: { x1: 30, y1: 30, x2: 10, y2: 10 },
        },
        null,
      ],
    });
    expect(clean.detections).toEqual([
      { class: 'abs', confidence: 1, box: { x1: 90, y1: 0, x2: 100, y2: 40 } },
      // corners given the wrong way round are put in order
      {
        class: 'oil',
        confidence: 0.4,
        box: { x1: 10, y1: 10, x2: 30, y2: 30 },
      },
    ]);
    expect(clean.model).toBeNull();
  });

  it('throws without an image size or a detections list', () => {
    expect(() => sanitisePrediction({ detections: [] })).toThrow('image size');
    expect(() =>
      sanitisePrediction({ image: { width: 1, height: 1 } }),
    ).toThrow('detections');
    expect(() => sanitisePrediction(null)).toThrow();
  });
});

describe('ML_SERVICE (useFactory) and the fallback', () => {
  const http = {} as HttpMlService;
  const unavailable = new UnavailableMlService();

  it('the HTTP client only when ML_SERVICE_URL has a value', () => {
    expect(chooseMlService('http://localhost:8000', http, unavailable)).toBe(
      http,
    );
    expect(chooseMlService('', http, unavailable)).toBe(unavailable);
    expect(chooseMlService('  ', http, unavailable)).toBe(unavailable);
    expect(chooseMlService(undefined, http, unavailable)).toBe(unavailable);
  });

  it('UnavailableMlService never throws: it answers "unavailable"', async () => {
    expect(await unavailable.predict()).toEqual({
      status: 'UNAVAILABLE',
      message: DETECTOR_MESSAGES.UNAVAILABLE,
    });
    expect(await unavailable.health()).toMatchObject({
      status: 'UNAVAILABLE',
      classes: [],
    });
  });
});
