// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Inject, Injectable, Logger } from '@nestjs/common';
import { GeoPoint } from '../geo/geo.service';
import {
  RouteAlertsResultDto,
  WeatherAlertDto,
  WeatherAlertsDto,
} from './dto/weather-alerts.dto';
import {
  AlertLevel,
  AlertType,
  LEVEL_RANK,
  THRESHOLDS,
  WEATHER_SERVICE,
  WEATHER_UNAVAILABLE,
} from './weather.constants';
import type {
  AirQuality,
  WeatherProvider,
  WeatherReading,
  WeatherSnapshot,
} from './weather-provider.interface';

// One hazard found in the data, before it becomes an alert.
// en / ur describe WHAT it is, e.g. "Dense fog (visibility 400 m)".
interface Hazard {
  type: AlertType;
  severe: boolean;
  en: string;
  ur: string; // Roman Urdu
}

// What to do, per hazard (English and Roman Urdu)
const ADVICE: Record<AlertType, { en: string; ur: string }> = {
  [AlertType.FOG]: {
    en: 'Drive slowly with low-beam lights and keep a long gap.',
    ur: 'Ahista chalayein, low-beam lights on rakhein aur fasla zyada rakhein.',
  },
  [AlertType.RAIN]: {
    en: 'Roads may flood and braking takes longer; avoid underpasses.',
    ur: 'Sarkon par pani jama ho sakta hai, ahista chalayein aur underpass se bachein.',
  },
  [AlertType.WIND]: {
    en: 'Hold the steering firmly; bikers should take extra care.',
    ur: 'Steering mazbooti se pakrein, bike walay khaas ehtiyat karein.',
  },
  [AlertType.SMOG]: {
    en: 'Wear a mask, keep the windows closed and use low-beam lights.',
    ur: 'Mask pehnein, khirkiyan band rakhein aur low-beam lights istemal karein.',
  },
};
const AVOID_TRAVEL = {
  en: 'Avoid travel unless necessary.',
  ur: 'Zaroori na ho to safar na karein.',
};
const PLAN_AHEAD = {
  en: 'Plan your trip early.',
  ur: 'Safar pehle se plan karein.',
};

// Is the weather code one of these? (null = no code: never)
const hasCode = (codes: readonly number[], code: number | null) =>
  code !== null && codes.includes(code);

// FOG: visibility under 1000 m, or WMO code 45 / 48
function fogHazard(s: WeatherSnapshot): Hazard | null {
  const v = s.visibilityM;
  const lowVisibility = v !== null && v < THRESHOLDS.fogVisibilityM;
  if (!lowVisibility && !hasCode(THRESHOLDS.fogCodes, s.weatherCode)) {
    return null;
  }
  // The code alone gives no distance, so the number is shown only if low
  const shown = lowVisibility ? v : null;
  const severe = shown !== null && shown < THRESHOLDS.severeFogVisibilityM;
  return {
    type: AlertType.FOG,
    severe,
    en:
      (severe ? 'Very dense fog' : 'Dense fog') +
      (shown !== null ? ` (visibility ${shown} m)` : ''),
    ur:
      (severe ? 'Bohat ghani dhund' : 'Ghani dhund') +
      (shown !== null ? ` (nazar ${shown} meter)` : ''),
  };
}

// RAIN: over 5 mm per hour, or a thunderstorm code (95 / 96 / 99)
function rainHazard(s: WeatherSnapshot): Hazard | null {
  const mm = s.precipitationMmPerHour;
  const heavy = mm !== null && mm > THRESHOLDS.heavyRainMmPerHour;
  const storm = hasCode(THRESHOLDS.thunderstormCodes, s.weatherCode);
  if (!heavy && !storm) return null;

  const hail = hasCode(THRESHOLDS.hailCodes, s.weatherCode);
  const amount = mm !== null && mm > 0 ? mm : null;
  return {
    type: AlertType.RAIN,
    severe:
      hail || (amount !== null && amount > THRESHOLDS.severeRainMmPerHour),
    en:
      (hail
        ? 'Thunderstorm with hail'
        : storm
          ? 'Thunderstorm'
          : 'Heavy rain') + (amount !== null ? ` (${amount} mm/h)` : ''),
    ur:
      (hail
        ? 'Olay aur toofan'
        : storm
          ? 'Garaj chamak aur toofan'
          : 'Tez barish') +
      (amount !== null ? ` (${amount} mm fi ghanta)` : ''),
  };
}

// WIND: over 50 km/h
function windHazard(s: WeatherSnapshot): Hazard | null {
  const kmh = s.windKmh;
  if (kmh === null || kmh <= THRESHOLDS.strongWindKmh) return null;
  const severe = kmh > THRESHOLDS.severeWindKmh;
  return {
    type: AlertType.WIND,
    severe,
    en: `${severe ? 'Storm-force wind' : 'Strong wind'} (${kmh} km/h)`,
    ur: `${severe ? 'Aandhi' : 'Tez hawa'} (${kmh} km fi ghanta)`,
  };
}

// SMOG: US AQI over 150 OR PM2.5 over 55 (either one is enough)
function smogHazard(air: AirQuality | null): Hazard | null {
  if (!air) return null; // the air-quality server did not answer
  const { usAqi, pm25 } = air;
  const above = (value: number | null, limit: number) =>
    value !== null && value > limit;

  if (
    !above(usAqi, THRESHOLDS.smogUsAqi) &&
    !above(pm25, THRESHOLDS.smogPm25)
  ) {
    return null;
  }
  const severe =
    above(usAqi, THRESHOLDS.hazardousUsAqi) ||
    above(pm25, THRESHOLDS.hazardousPm25);
  const numbers = [
    usAqi !== null ? `US AQI ${usAqi}` : null,
    pm25 !== null ? `PM2.5 ${pm25} µg/m³` : null,
  ]
    .filter((part) => part !== null)
    .join(', ');
  return {
    type: AlertType.SMOG,
    severe,
    en: severe
      ? `Hazardous smog: very unhealthy air (${numbers})`
      : `Smog: unhealthy air (${numbers})`,
    ur: severe
      ? `Khatarnak smog: hawa bohat zehreeli hai (${numbers})`
      : `Smog: hawa sehat ke liye nuqsandeh hai (${numbers})`,
  };
}

// Fog, rain and wind in one snapshot (now, or one forecast hour)
function weatherHazards(s: WeatherSnapshot): Hazard[] {
  return [fogHazard(s), rainHazard(s), windHazard(s)].filter(
    (hazard) => hazard !== null,
  );
}

// Hazard -> alert with a level and the two messages.
// expectedAt null = happening now (WARNING / DANGER), else forecast (INFO).
function toAlert(hazard: Hazard, expectedAt: string | null): WeatherAlertDto {
  if (expectedAt) {
    const time = expectedAt.slice(11, 16); // "2026-12-15T18:00" -> "18:00"
    const what = hazard.ur.charAt(0).toLowerCase() + hazard.ur.slice(1);
    return {
      type: hazard.type,
      level: AlertLevel.INFO,
      message: `${hazard.en} expected around ${time}. ${PLAN_AHEAD.en}`,
      messageUrdu: `${time} baje ke qareeb ${what} ka imkaan hai. ${PLAN_AHEAD.ur}`,
      expectedAt,
    };
  }
  const advice = ADVICE[hazard.type];
  return {
    type: hazard.type,
    level: hazard.severe ? AlertLevel.DANGER : AlertLevel.WARNING,
    message: [hazard.en + '.', advice.en, hazard.severe ? AVOID_TRAVEL.en : '']
      .join(' ')
      .trim(),
    messageUrdu: [
      hazard.ur + '.',
      advice.ur,
      hazard.severe ? AVOID_TRAVEL.ur : '',
    ]
      .join(' ')
      .trim(),
    expectedAt: null,
  };
}

// The worst of several levels (null = no alert at all)
export function worstLevel(
  levels: (AlertLevel | undefined)[],
): AlertLevel | null {
  let worst: AlertLevel | null = null;
  for (const level of levels) {
    if (level && (!worst || LEVEL_RANK[level] > LEVEL_RANK[worst])) {
      worst = level;
    }
  }
  return worst;
}

// Day 6: turns raw weather into simple, bilingual road alerts.
// The weather itself comes from whatever is registered under the
// WEATHER_SERVICE token (Open-Meteo in the app, fake data in the tests).
@Injectable()
export class AlertsService {
  private readonly logger = new Logger(AlertsService.name);

  // @Inject(token): WeatherProvider is an interface, which does not exist
  // at runtime, so Nest needs the token to know what to pass in.
  constructor(
    @Inject(WEATHER_SERVICE) private readonly weather: WeatherProvider,
  ) {}

  // GET /api/weather/alerts. A weather API that is down is NOT an error
  // for our users: they get { alerts: [], source: "unavailable" } (200).
  async alertsFor(point: GeoPoint): Promise<WeatherAlertsDto> {
    let reading: WeatherReading;
    try {
      reading = await this.weather.getWeather(point);
    } catch (error) {
      this.logger.warn(
        `Weather unavailable at ${point.lat},${point.lng} (${(error as Error).message})`,
      );
      return { alerts: [], source: WEATHER_UNAVAILABLE };
    }
    return { source: reading.source, alerts: this.buildAlerts(reading) };
  }

  // POST /api/weather/route-alerts: the worst alert at each point and the
  // worst level of the whole trip. The points are checked in parallel;
  // points in the same ~1 km cell share one cached Open-Meteo call.
  async routeAlerts(points: GeoPoint[]): Promise<RouteAlertsResultDto> {
    const results = await Promise.all(points.map((p) => this.alertsFor(p)));
    const perPoint = points.map((point, i) => ({
      lat: point.lat,
      lng: point.lng,
      source: results[i].source,
      alert: results[i].alerts[0] ?? null, // alerts are sorted worst first
    }));

    const failed = perPoint.filter((p) => p.source === WEATHER_UNAVAILABLE);
    let source = results[0]?.source ?? WEATHER_UNAVAILABLE;
    if (failed.length > 0 && failed.length < perPoint.length)
      source = 'partial';

    return {
      source,
      overallLevel: worstLevel(perPoint.map((p) => p.alert?.level)),
      points: perPoint,
    };
  }

  // The threshold rules (pure: no HTTP, easy to unit test)
  buildAlerts(reading: WeatherReading): WeatherAlertDto[] {
    // 1. Happening NOW -> WARNING, or DANGER when severe
    const now = [
      ...weatherHazards(reading.current),
      smogHazard(reading.air),
    ].filter((hazard) => hazard !== null);
    const alerts = now.map((hazard) => toAlert(hazard, null));

    // 2. The next 12 hours -> INFO, once per type (the first hour it shows
    //    up), and only if that type is not already happening now
    const seen = new Set(now.map((hazard) => hazard.type));
    for (const hour of reading.next12Hours) {
      for (const hazard of weatherHazards(hour)) {
        if (seen.has(hazard.type)) continue;
        seen.add(hazard.type);
        alerts.push(toAlert(hazard, hour.time));
      }
    }

    // 3. Worst first. sort() is stable, so equal levels keep this order.
    return alerts.sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
  }
}
