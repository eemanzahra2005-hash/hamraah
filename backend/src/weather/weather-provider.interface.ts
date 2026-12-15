// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { GeoPoint } from '../geo/geo.service';

// The weather at one moment. null = the API had no value for it.
export interface WeatherSnapshot {
  time: string; // Pakistan time, e.g. "2026-12-15T18:00"
  visibilityM: number | null; // metres
  precipitationMmPerHour: number | null; // rain, mm per hour
  weatherCode: number | null; // WMO code: 45 fog, 95 thunderstorm, ...
  windKmh: number | null; // wind speed 10 m above the ground
}

// Air pollution now (smog)
export interface AirQuality {
  pm25: number | null; // fine dust, µg/m³
  usAqi: number | null; // US Air Quality Index, 0-500
}

export interface WeatherReading {
  source: string; // who answered, e.g. "open-meteo"
  current: WeatherSnapshot;
  next12Hours: WeatherSnapshot[]; // the hours AFTER now, at most 12
  air: AirQuality | null; // null = the air-quality server did not answer
}

// The contract of every weather source. AlertsService injects it with the
// WEATHER_SERVICE token and never knows which API is behind it.
// It REJECTS (throws) when the weather cannot be read.
export interface WeatherProvider {
  getWeather(point: GeoPoint): Promise<WeatherReading>;
}
