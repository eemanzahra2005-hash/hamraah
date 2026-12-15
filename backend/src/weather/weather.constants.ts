// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C

// Day 6: injection token for the weather data source (same idea as
// ROUTING_SERVICE and OCR_SERVICE). AlertsService asks for "a
// WeatherProvider", not for Open-Meteo, so a unit test can hand it fake
// weather and another weather API can replace Open-Meteo in one line.
export const WEATHER_SERVICE = Symbol('WEATHER_SERVICE');

// Open-Meteo: free, no API key, no sign-up. Weather and air quality are two
// different servers, so one reading = two HTTP calls (made in parallel).
export const OPEN_METEO_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
export const OPEN_METEO_AIR_QUALITY_URL =
  'https://air-quality-api.open-meteo.com/v1/air-quality';
// Hours are returned in Pakistan time, e.g. "2026-12-15T18:00"
export const WEATHER_TIMEZONE = 'Asia/Karachi';
export const FORECAST_HOURS = 12;

// Give up after 5 seconds: a weather warning must never block the app
export const WEATHER_TIMEOUT_MS = 5000;

// Weather changes slowly, so one answer is reused for 15 minutes for the
// same place (and Open-Meteo's free limit of 10,000 calls a day is safe).
export const WEATHER_CACHE_TTL_MS = 15 * 60 * 1000;
// "Same place" = same coordinates rounded to 2 decimals (about 1.1 km).
// Open-Meteo's weather cells are several km wide, so nearer points would
// get the same answer anyway.
export const CACHE_DECIMALS = 2;

// The "source" when Open-Meteo did not answer (alerts is then empty)
export const WEATHER_UNAVAILABLE = 'unavailable';

// POST /api/weather/route-alerts: at most 10 points per route
export const MAX_ROUTE_POINTS = 10;

// String enums: the JSON shows "WARNING", not 1
export enum AlertLevel {
  INFO = 'INFO', // expected in the next 12 hours, not happening now
  WARNING = 'WARNING', // happening now, drive carefully
  DANGER = 'DANGER', // happening now and severe, avoid travel
}

export enum AlertType {
  FOG = 'FOG',
  RAIN = 'RAIN',
  WIND = 'WIND',
  SMOG = 'SMOG',
}

// Used to find the "worst" alert: a higher number is more serious
export const LEVEL_RANK: Record<AlertLevel, number> = {
  [AlertLevel.INFO]: 1,
  [AlertLevel.WARNING]: 2,
  [AlertLevel.DANGER]: 3,
};

// All thresholds in one place. A value must be ABOVE (or, for visibility,
// BELOW) the number: exactly 5 mm/h is not yet "heavy rain".
// Weather codes are the WMO codes Open-Meteo uses.
export const THRESHOLDS = {
  fogVisibilityM: 1000, // below: dense fog (WARNING)
  severeFogVisibilityM: 200, // below: very dense fog (DANGER)
  fogCodes: [45, 48], // 45 fog, 48 freezing (rime) fog
  heavyRainMmPerHour: 5, // above: heavy rain (WARNING)
  severeRainMmPerHour: 15, // above: very heavy rain, roads flood (DANGER)
  thunderstormCodes: [95, 96, 99], // thunderstorm (WARNING)
  hailCodes: [96, 99], // thunderstorm with hail (DANGER)
  strongWindKmh: 50, // above: strong wind (WARNING)
  severeWindKmh: 75, // above: storm, e.g. a dust storm (DANGER)
  smogUsAqi: 150, // above: "Unhealthy" (WARNING)
  smogPm25: 55, // µg/m³, the same "Unhealthy" level as US AQI 150
  hazardousUsAqi: 300, // above: "Hazardous" (DANGER)
  hazardousPm25: 225, // µg/m³, the same "Hazardous" level as US AQI 300
} as const;
