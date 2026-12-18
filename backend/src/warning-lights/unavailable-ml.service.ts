// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable } from '@nestjs/common';
import { DETECTOR_MESSAGES } from './ml.constants';
import type { MlHealth, MlResult, MlService } from './ml-service.interface';

// Day 12: the FALLBACK detector. Used when ML_SERVICE_URL is empty, and by
// HttpMlService when the Python service is down or answers nonsense. It
// never throws: it always answers "detector unavailable", so the app keeps
// working (the guide, the history and booking still work).
// Same idea as Haversine for OSRM (Day 4) and the keyword rules for Gemini
// (Day 6).
@Injectable()
export class UnavailableMlService implements MlService {
  health(): Promise<MlHealth> {
    return Promise.resolve({
      status: 'UNAVAILABLE',
      message: DETECTOR_MESSAGES.UNAVAILABLE,
      classes: [],
    });
  }

  predict(): Promise<MlResult> {
    return Promise.resolve({
      status: 'UNAVAILABLE',
      message: DETECTOR_MESSAGES.UNAVAILABLE,
    });
  }
}
