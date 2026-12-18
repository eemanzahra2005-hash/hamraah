// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DETECTOR_MESSAGES,
  ML_HEALTH_TIMEOUT_MS,
  ML_PREDICT_TIMEOUT_MS,
} from './ml.constants';
import type {
  MlDetection,
  MlHealth,
  MlPrediction,
  MlResult,
  MlService,
} from './ml-service.interface';
import { UnavailableMlService } from './unavailable-ml.service';

// A dashboard has at most a dozen lights; more means a broken answer
const MAX_DETECTIONS = 50;

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const round = (value: number, digits: number) =>
  Math.round(value * 10 ** digits) / 10 ** digits;

// NEVER trust another service's answer (like Gemini's on Day 6): every
// field is checked here. A wrong detection is dropped; a wrong overall
// answer throws, and the caller falls back to "unavailable".
export function sanitisePrediction(raw: unknown): MlPrediction {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;
  const image = (body.image ?? {}) as Record<string, unknown>;
  const width = image.width;
  const height = image.height;
  if (!isNumber(width) || !isNumber(height) || width < 1 || height < 1) {
    throw new Error('the answer has no image size');
  }
  if (!Array.isArray(body.detections)) {
    throw new Error('the answer has no detections list');
  }

  const detections: MlDetection[] = [];
  for (const item of body.detections.slice(0, MAX_DETECTIONS)) {
    const d = (item ?? {}) as Record<string, unknown>;
    const box = (d.box ?? {}) as Record<string, unknown>;
    const name = typeof d.class === 'string' ? d.class.trim() : '';
    const corners = [box.x1, box.y1, box.x2, box.y2];
    if (!name || !isNumber(d.confidence) || !corners.every(isNumber)) {
      continue; // one bad row is skipped, the others are kept
    }
    // Inside the photo, and x1 <= x2, y1 <= y2
    const [x1, y1, x2, y2] = corners as number[];
    const left = clamp(Math.min(x1, x2), 0, width);
    const right = clamp(Math.max(x1, x2), 0, width);
    const top = clamp(Math.min(y1, y2), 0, height);
    const bottom = clamp(Math.max(y1, y2), 0, height);
    detections.push({
      class: name.slice(0, 100),
      confidence: round(clamp(d.confidence, 0, 1), 4),
      box: {
        x1: round(left, 1),
        y1: round(top, 1),
        x2: round(right, 1),
        y2: round(bottom, 1),
      },
    });
  }
  return {
    detections,
    image: { width: Math.round(width), height: Math.round(height) },
    model: typeof body.model === 'string' ? body.model.slice(0, 100) : null,
  };
}

// Day 12: talks to the Python ML service (ml-service/, FastAPI) over HTTP.
// If it cannot be reached (not started, crashed, too slow), the injected
// UnavailableMlService answers instead, so a scan never ends in a 500.
@Injectable()
export class HttpMlService implements MlService {
  private readonly logger = new Logger(HttpMlService.name);
  private readonly baseUrl: string;

  constructor(
    config: ConfigService,
    private readonly fallback: UnavailableMlService,
  ) {
    // "http://localhost:8000/" -> "http://localhost:8000"
    this.baseUrl = (config.get<string>('ML_SERVICE_URL') ?? '')
      .trim()
      .replace(/\/+$/, '');
  }

  async health(): Promise<MlHealth> {
    try {
      const response = await fetch(`${this.baseUrl}/health`, {
        signal: AbortSignal.timeout(ML_HEALTH_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = (await response.json()) as Record<string, unknown>;
      if (body.modelLoaded !== true) {
        return {
          status: 'MODEL_NOT_TRAINED',
          message: DETECTOR_MESSAGES.MODEL_NOT_TRAINED,
          classes: [],
        };
      }
      const classes = Array.isArray(body.classes)
        ? body.classes.filter((c): c is string => typeof c === 'string')
        : [];
      return { status: 'READY', message: 'Ready', classes };
    } catch (error) {
      this.logger.warn(`ML service health failed: ${(error as Error).message}`);
      return this.fallback.health();
    }
  }

  async predict(image: Buffer, mimeType: string): Promise<MlResult> {
    // multipart/form-data, field "file": what FastAPI's UploadFile reads.
    // new Uint8Array(...) copies the bytes into a plain ArrayBuffer for Blob.
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(image)], { type: mimeType }),
      'dashboard',
    );

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/predict`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(ML_PREDICT_TIMEOUT_MS),
      });
    } catch (error) {
      // Connection refused, DNS error or the timeout
      this.logger.warn(`ML service unreachable: ${(error as Error).message}`);
      return this.fallback.predict();
    }

    // 503 = the service runs, but the model is not trained yet
    if (response.status === 503) {
      return {
        status: 'MODEL_NOT_TRAINED',
        message: DETECTOR_MESSAGES.MODEL_NOT_TRAINED,
      };
    }
    // 400 / 413 / 415 = it could not read this photo (e.g. damaged inside,
    // although its first bytes looked like a picture)
    if ([400, 413, 415].includes(response.status)) {
      const detail = await this.detailOf(response);
      return {
        status: 'BAD_IMAGE',
        message: detail ?? 'The photo could not be read. Try another photo.',
      };
    }
    if (!response.ok) {
      this.logger.warn(`ML service answered HTTP ${response.status}`);
      return this.fallback.predict();
    }

    try {
      const prediction = sanitisePrediction(await response.json());
      return { status: 'OK', prediction };
    } catch (error) {
      this.logger.warn(
        `ML service sent a bad answer: ${(error as Error).message}`,
      );
      return this.fallback.predict();
    }
  }

  // FastAPI errors look like { "detail": "..." }
  private async detailOf(response: Response): Promise<string | null> {
    try {
      const body = (await response.json()) as { detail?: unknown };
      return typeof body.detail === 'string' ? body.detail.slice(0, 200) : null;
    } catch {
      return null;
    }
  }
}
