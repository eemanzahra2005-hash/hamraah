// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable, Logger } from '@nestjs/common';
import { GeoPoint } from '../geo/geo.service';
import {
  CACHE_DECIMALS,
  FORECAST_HOURS,
  OPEN_METEO_AIR_QUALITY_URL,
  OPEN_METEO_FORECAST_URL,
  WEATHER_CACHE_TTL_MS,
  WEATHER_TIMEOUT_MS,
  WEATHER_TIMEZONE,
} from './weather.constants';
import {
  AirQuality,
  WeatherProvider,
  WeatherReading,
  WeatherSnapshot,
} from './weather-provider.interface';

// The fields we ask for, the same list for "now" and for each hour
const WEATHER_FIELDS = 'visibility,precipitation,weather_code,wind_speed_10m';
const AIR_FIELDS = 'pm2_5,us_aqi';

type Value = number | null;

// The parts of Open-Meteo's answers that we read
interface ForecastResponse {
  current?: {
    time: string;
    interval?: number; // seconds the "current" values cover (900 = 15 min)
    visibility?: Value;
    precipitation?: Value; // mm in that interval, NOT per hour
    weather_code?: Value;
    wind_speed_10m?: Value; // km/h
  };
  hourly?: {
    time: string[];
    visibility?: Value[];
    precipitation?: Value[]; // mm in the hour = mm per hour
    weather_code?: Value[];
    wind_speed_10m?: Value[];
  };
}

interface AirQualityResponse {
  current?: { pm2_5?: Value; us_aqi?: Value };
}

interface CacheEntry {
  expiresAt: number; // Date.now() in ms
  reading: Promise<WeatherReading>;
}

const roundTo = (value: number, decimals: number) =>
  Number(value.toFixed(decimals));

// Weather from the free Open-Meteo API, kept in memory for 15 minutes.
// Nest providers are singletons by default: ONE instance (and so ONE cache)
// is shared by every request.
@Injectable()
export class OpenMeteoWeatherService implements WeatherProvider {
  private readonly logger = new Logger(OpenMeteoWeatherService.name);

  // Key "33.71,73.06". The PROMISE is cached, not the result: if 10 route
  // points fall in the same cell, Open-Meteo is still called only once.
  // Only points inside Islamabad/Rawalpindi arrive here (the pipe and the
  // DTO check that), so there are at most ~2,800 different keys.
  private readonly cache = new Map<string, CacheEntry>();

  getWeather(point: GeoPoint): Promise<WeatherReading> {
    const lat = roundTo(point.lat, CACHE_DECIMALS);
    const lng = roundTo(point.lng, CACHE_DECIMALS);
    const key = `${lat},${lng}`;

    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.reading;
    }

    const reading = this.fetchReading(lat, lng);
    this.cache.set(key, {
      expiresAt: Date.now() + WEATHER_CACHE_TTL_MS,
      reading,
    });
    // Keep only complete answers: after a failure (or without air quality)
    // the next request asks Open-Meteo again instead of waiting 15 minutes.
    reading.then(
      (result) => {
        if (!result.air) this.forget(key, reading);
      },
      () => this.forget(key, reading),
    );
    return reading;
  }

  private forget(key: string, reading: Promise<WeatherReading>) {
    // Only remove OUR entry, not a newer one for the same key
    if (this.cache.get(key)?.reading === reading) this.cache.delete(key);
  }

  // Weather and air quality in parallel. Without the weather there is
  // nothing to show, so its failure is thrown. Air quality only adds the
  // smog check, so if it fails the fog / rain / wind alerts still work.
  private async fetchReading(
    lat: number,
    lng: number,
  ): Promise<WeatherReading> {
    const [forecast, air] = await Promise.allSettled([
      this.fetchForecast(lat, lng),
      this.fetchAirQuality(lat, lng),
    ]);
    if (forecast.status === 'rejected') {
      throw forecast.reason;
    }
    if (air.status === 'rejected') {
      this.logger.warn(
        `Open-Meteo air quality failed (${(air.reason as Error).message}), no smog check`,
      );
    }
    return {
      source: 'open-meteo',
      ...forecast.value,
      air: air.status === 'fulfilled' ? air.value : null,
    };
  }

  // GET /v1/forecast?latitude=33.71&longitude=73.06
  //     &current=visibility,...&hourly=visibility,...&forecast_hours=13
  private async fetchForecast(lat: number, lng: number) {
    const body = await this.getJson<ForecastResponse>(OPEN_METEO_FORECAST_URL, {
      latitude: String(lat),
      longitude: String(lng),
      current: WEATHER_FIELDS,
      hourly: WEATHER_FIELDS,
      // The list starts at the CURRENT hour (already partly over),
      // so one extra hour still leaves 12 future hours.
      forecast_hours: String(FORECAST_HOURS + 1),
      timezone: WEATHER_TIMEZONE,
    });
    const now = body.current;
    if (!now) throw new Error('Open-Meteo sent no current weather');

    // "current" precipitation is the rain of the last `interval` seconds
    // (15 minutes), so x 4 turns it into mm per hour like the hourly values.
    const interval = now.interval && now.interval > 0 ? now.interval : 3600;
    const current: WeatherSnapshot = {
      time: now.time,
      visibilityM: now.visibility ?? null,
      precipitationMmPerHour:
        typeof now.precipitation === 'number'
          ? roundTo((now.precipitation * 3600) / interval, 1)
          : null,
      weatherCode: now.weather_code ?? null,
      windKmh: now.wind_speed_10m ?? null,
    };

    // Open-Meteo sends one array per field; we turn them into one object
    // per hour, and keep only the hours after "now" (text comparison works
    // because both times have the same "YYYY-MM-DDTHH:mm" format).
    const hourly = body.hourly;
    const next12Hours: WeatherSnapshot[] = (hourly?.time ?? [])
      .map((time, i) => ({
        time,
        visibilityM: hourly?.visibility?.[i] ?? null,
        precipitationMmPerHour: hourly?.precipitation?.[i] ?? null,
        weatherCode: hourly?.weather_code?.[i] ?? null,
        windKmh: hourly?.wind_speed_10m?.[i] ?? null,
      }))
      .filter((hour) => hour.time > current.time)
      .slice(0, FORECAST_HOURS);

    return { current, next12Hours };
  }

  // GET /v1/air-quality?latitude=33.71&longitude=73.06&current=pm2_5,us_aqi
  private async fetchAirQuality(lat: number, lng: number): Promise<AirQuality> {
    const body = await this.getJson<AirQualityResponse>(
      OPEN_METEO_AIR_QUALITY_URL,
      {
        latitude: String(lat),
        longitude: String(lng),
        current: AIR_FIELDS,
        timezone: WEATHER_TIMEZONE,
      },
    );
    if (!body.current) throw new Error('Open-Meteo sent no air quality');
    return {
      pm25: body.current.pm2_5 ?? null,
      usAqi: body.current.us_aqi ?? null,
    };
  }

  // fetch is built into Node 18+. AbortSignal.timeout() cancels the call
  // after 5 seconds, which throws like any other network error.
  private async getJson<T>(
    url: string,
    params: Record<string, string>,
  ): Promise<T> {
    const response = await fetch(`${url}?${new URLSearchParams(params)}`, {
      signal: AbortSignal.timeout(WEATHER_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return (await response.json()) as T;
  }
}
