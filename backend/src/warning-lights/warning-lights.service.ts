// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  BadRequestException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AI_PROVIDER } from '../ai/ai.constants';
import type {
  WarningExplanation,
  WarningLightExplainer,
} from '../ai/intent-provider.interface';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import {
  Paginated,
  PaginationQueryDto,
} from '../common/dto/pagination-query.dto';
import { ServiceCode, WarningSeverity } from '../common/enums';
import { ScanDetection, WarningScan } from './entities/warning-scan.entity';
import { ML_SERVICE } from './ml.constants';
import type { MlDetection, MlHealth, MlService } from './ml-service.interface';
import {
  SEVERITY_RANK,
  ServiceSuggestion,
  WarningLightCatalogue,
  WarningLightInfo,
} from './warning-light-catalogue';

// One card on the result screen: a light with everything the customer
// needs (the same light found twice = one card, with its best confidence)
export interface ScanLight {
  key: string;
  name: string;
  known: boolean; // false = not in our JSON (safe default advice)
  severity: WarningSeverity;
  meaning: string;
  whatToDo: string[];
  service: ServiceSuggestion | null;
  confidence: number;
  classes: string[]; // the model's class names behind this card
}

export interface SuggestedService extends ServiceSuggestion {
  lightKey: string;
  lightName: string;
}

export interface ScanResult {
  id: string;
  createdAt: Date;
  severity: WarningSeverity | null;
  lights: ScanLight[]; // worst first
  detections: ScanDetection[]; // one per box, for the canvas
  suggestedService: SuggestedService | null;
  explanation: WarningExplanation;
  image: { width: number; height: number };
  model: string | null;
}

// Sort worst first, then the most certain first
const byUrgency = (a: ScanLight, b: ScanLight) =>
  SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] ||
  b.confidence - a.confidence;

// Day 12: the warning-light detector, put together from four parts:
//   ML_SERVICE   finds the lights on the photo (Python, YOLOv8)
//   catalogue    what each light means (backend/data/warning-lights.json)
//   AI_PROVIDER  a short friendly explanation (Gemini, or the rules)
//   repository   the customer's scan history (PostgreSQL)
@Injectable()
export class WarningLightsService {
  constructor(
    @Inject(ML_SERVICE) private readonly ml: MlService,
    @Inject(AI_PROVIDER) private readonly ai: WarningLightExplainer,
    private readonly catalogue: WarningLightCatalogue,
    @InjectRepository(WarningScan)
    private readonly scans: Repository<WarningScan>,
  ) {}

  // GET /warning-lights/status: can the page offer the camera button?
  // Day 12B: the class list shown to the customer leaves out the digits.
  async status(): Promise<MlHealth & { knownLights: number }> {
    const health = await this.ml.health();
    return {
      ...health,
      classes: health.classes.filter((name) => !this.catalogue.isIgnored(name)),
      knownLights: this.catalogue.all().length,
    };
  }

  // GET /warning-lights/guide: every light we can explain (works even
  // while the model is not trained). The aliases are internal.
  guide() {
    return this.catalogue
      .all()
      .map(({ aliases: _aliases, ...light }) => light)
      .sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]);
  }

  // POST /warning-lights/scan
  async scan(user: AuthUser, file: Express.Multer.File): Promise<ScanResult> {
    const result = await this.ml.predict(file.buffer, file.mimetype);
    if (result.status === 'BAD_IMAGE') {
      throw new BadRequestException(result.message);
    }
    if (result.status !== 'OK') {
      // 503 "try again later": the frontend shows the friendly state
      throw new ServiceUnavailableException(result.message);
    }
    const { prediction } = result;

    // 1. Each box -> our light (or the safe "unknown" advice).
    // Day 12B: boxes of an ignored class (the digits 0-9 of the speedometer)
    // are dropped FIRST, so they are never matched, saved or shown.
    const found = prediction.detections
      .filter((detection) => !this.catalogue.isIgnored(detection.class))
      .map((detection) => ({
        detection,
        light: this.catalogue.match(detection.class),
      }));
    const detections: ScanDetection[] = found.map(({ detection, light }) =>
      this.toScanDetection(detection, light),
    );

    // 2. One card per light, worst first
    const lights = this.toCards(found);
    const severity = lights[0]?.severity ?? null;
    const suggestedService = this.suggest(lights);

    // 3. The short explanation (never blocks the scan: the rules answer
    //    if Gemini is slow or down)
    const explanation = await this.ai.explainWarningLights(
      lights.map(({ name, severity: s, meaning, whatToDo }) => ({
        name,
        severity: s,
        meaning,
        whatToDo,
      })),
    );

    // 4. Save it in the customer's history (the photo itself is not kept)
    const scan = await this.scans.save(
      this.scans.create({
        customerId: user.id,
        detections,
        severity,
        suggestedService: suggestedService?.code ?? null,
        explanation: explanation.text,
        explanationProvider: explanation.provider,
        imageWidth: prediction.image.width,
        imageHeight: prediction.image.height,
      }),
    );

    return {
      id: scan.id,
      createdAt: scan.createdAt,
      severity,
      lights,
      detections,
      suggestedService,
      explanation,
      image: prediction.image,
      model: prediction.model,
    };
  }

  // GET /warning-lights/scans: my own scans, newest first
  async history(
    user: AuthUser,
    query: PaginationQueryDto,
  ): Promise<Paginated<ReturnType<WarningLightsService['toHistoryRow']>>> {
    const { page, limit } = query;
    const [rows, total] = await this.scans.findAndCount({
      where: { customerId: user.id }, // only MY scans, never someone else's
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return {
      data: rows.map((row) => this.toHistoryRow(row)),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  private toHistoryRow(row: WarningScan) {
    return {
      id: row.id,
      createdAt: row.createdAt,
      severity: row.severity,
      suggestedService: row.suggestedService,
      explanation: row.explanation,
      explanationProvider: row.explanationProvider,
      detections: row.detections,
      image: { width: row.imageWidth, height: row.imageHeight },
    };
  }

  private toScanDetection(
    detection: MlDetection,
    light: WarningLightInfo | null,
  ): ScanDetection {
    const info = light ?? this.catalogue.unknown;
    return {
      class: detection.class,
      key: info.key,
      name: info.name,
      severity: info.severity,
      confidence: detection.confidence,
      box: detection.box,
    };
  }

  private toCards(
    found: { detection: MlDetection; light: WarningLightInfo | null }[],
  ): ScanLight[] {
    const cards = new Map<string, ScanLight>();
    for (const { detection, light } of found) {
      const info = light ?? this.catalogue.unknown;
      const card = cards.get(info.key);
      if (card) {
        card.confidence = Math.max(card.confidence, detection.confidence);
        if (!card.classes.includes(detection.class)) {
          card.classes.push(detection.class);
        }
        continue;
      }
      cards.set(info.key, {
        key: info.key,
        name: info.name,
        known: light !== null,
        severity: info.severity,
        meaning: info.meaning,
        whatToDo: info.whatToDo,
        service: info.service,
        confidence: detection.confidence,
        classes: [detection.class],
      });
    }
    return [...cards.values()].sort(byUrgency);
  }

  // The service of the most urgent light that has one. For a MECHANIC job
  // the booking form needs notes (5-500 characters): we fill them with the
  // names of the lights, and the customer can still edit them.
  private suggest(lights: ScanLight[]): SuggestedService | null {
    const first = lights.find((light) => light.service !== null);
    if (!first?.service) return null;
    const details = { ...first.service.details };
    if (first.service.code === ServiceCode.MECHANIC) {
      const names = lights
        .filter((light) => light.service?.code === ServiceCode.MECHANIC)
        .map((light) => light.name);
      details.notes = `Dashboard warning ${names.length > 1 ? 'lights' : 'light'} (photo scan): ${names.join(', ')}`;
    }
    return {
      code: first.service.code,
      details,
      lightKey: first.key,
      lightName: first.name,
    };
  }
}
