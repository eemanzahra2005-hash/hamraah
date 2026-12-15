// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 6 unit tests for the alert thresholds. No internet: the WEATHER_SERVICE
// token is given a jest mock, so every reading here is made-up data.
import { Test } from '@nestjs/testing';
import { AlertsService } from './alerts.service';
import { AlertLevel, AlertType, WEATHER_SERVICE } from './weather.constants';
import type {
  AirQuality,
  WeatherReading,
  WeatherSnapshot,
} from './weather-provider.interface';

const NOW = '2026-12-15T08:30';

// Calm, clear weather; each test changes only what it is about
const clear = (time = NOW): WeatherSnapshot => ({
  time,
  visibilityM: 20000,
  precipitationMmPerHour: 0,
  weatherCode: 0,
  windKmh: 5,
});
const cleanAir: AirQuality = { pm25: 20, usAqi: 70 };

// A reading: `now` changes the current weather, `hours` are the next hours
// (09:00, 10:00, ...), `air` replaces the air quality (null = not answered)
function reading(
  now: Partial<WeatherSnapshot> = {},
  options: { hours?: Partial<WeatherSnapshot>[]; air?: AirQuality | null } = {},
): WeatherReading {
  return {
    source: 'open-meteo',
    current: { ...clear(), ...now },
    next12Hours: (options.hours ?? []).map((hour, i) => ({
      ...clear(`2026-12-15T${String(9 + i).padStart(2, '0')}:00`),
      ...hour,
    })),
    air: options.air === undefined ? cleanAir : options.air,
  };
}

describe('AlertsService', () => {
  let service: AlertsService;
  const weather = { getWeather: jest.fn() };

  beforeEach(async () => {
    // The fake provider is registered under the SAME token as Open-Meteo:
    // AlertsService cannot tell the difference (dependency injection).
    const moduleRef = await Test.createTestingModule({
      providers: [
        AlertsService,
        { provide: WEATHER_SERVICE, useValue: weather },
      ],
    }).compile();
    service = moduleRef.get(AlertsService);
    weather.getWeather.mockReset();
    jest.spyOn(service['logger'], 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  // [type, level] of each alert, to keep the expectations short
  const summary = (r: WeatherReading) =>
    service.buildAlerts(r).map((alert) => [alert.type, alert.level]);

  describe('thresholds (happening now)', () => {
    it('gives no alert for calm, clear weather and clean air', () => {
      expect(service.buildAlerts(reading())).toEqual([]);
    });

    it.each([
      [
        'visibility 999 m',
        { visibilityM: 999 },
        AlertType.FOG,
        AlertLevel.WARNING,
      ],
      [
        'visibility exactly 200 m',
        { visibilityM: 200 },
        AlertType.FOG,
        AlertLevel.WARNING,
      ],
      [
        'visibility 199 m',
        { visibilityM: 199 },
        AlertType.FOG,
        AlertLevel.DANGER,
      ],
      [
        'fog code 45 (no visibility value)',
        { weatherCode: 45, visibilityM: null },
        AlertType.FOG,
        AlertLevel.WARNING,
      ],
      [
        'rime fog code 48',
        { weatherCode: 48 },
        AlertType.FOG,
        AlertLevel.WARNING,
      ],
      [
        'rain 5.1 mm/h',
        { precipitationMmPerHour: 5.1 },
        AlertType.RAIN,
        AlertLevel.WARNING,
      ],
      [
        'rain 15.1 mm/h',
        { precipitationMmPerHour: 15.1 },
        AlertType.RAIN,
        AlertLevel.DANGER,
      ],
      [
        'thunderstorm code 95 with no rain yet',
        { weatherCode: 95 },
        AlertType.RAIN,
        AlertLevel.WARNING,
      ],
      [
        'thunderstorm with hail (96)',
        { weatherCode: 96 },
        AlertType.RAIN,
        AlertLevel.DANGER,
      ],
      [
        'thunderstorm with heavy hail (99)',
        { weatherCode: 99 },
        AlertType.RAIN,
        AlertLevel.DANGER,
      ],
      ['wind 50.1 km/h', { windKmh: 50.1 }, AlertType.WIND, AlertLevel.WARNING],
      ['wind 75.1 km/h', { windKmh: 75.1 }, AlertType.WIND, AlertLevel.DANGER],
    ])('%s -> %s %s', (_name, now, type, level) => {
      expect(summary(reading(now))).toEqual([[type, level]]);
    });

    it('gives no alert exactly AT a threshold (1000 m, 5 mm/h, 50 km/h) or for ordinary codes', () => {
      expect(
        summary(
          reading({
            visibilityM: 1000,
            precipitationMmPerHour: 5,
            windKmh: 50,
          }),
        ),
      ).toEqual([]);
      // 3 = overcast, 61 = light rain, 80 = rain showers: not alerts
      for (const code of [3, 61, 80]) {
        expect(summary(reading({ weatherCode: code }))).toEqual([]);
      }
    });

    it.each([
      ['US AQI 151', { usAqi: 151, pm25: 40 }, AlertLevel.WARNING],
      [
        'PM2.5 55.1 (AQI missing)',
        { usAqi: null, pm25: 55.1 },
        AlertLevel.WARNING,
      ],
      ['US AQI 301', { usAqi: 301, pm25: 50 }, AlertLevel.DANGER],
      ['PM2.5 225.1', { usAqi: 150, pm25: 225.1 }, AlertLevel.DANGER],
    ])('smog: %s -> %s', (_name, air, level) => {
      expect(summary(reading({}, { air }))).toEqual([[AlertType.SMOG, level]]);
    });

    it('no smog alert at exactly AQI 150 / PM2.5 55, or when air quality is missing', () => {
      expect(summary(reading({}, { air: { usAqi: 150, pm25: 55 } }))).toEqual(
        [],
      );
      expect(
        summary(reading({}, { air: { usAqi: null, pm25: null } })),
      ).toEqual([]);
      // Air-quality server down: the fog alert still works
      expect(summary(reading({ visibilityM: 500 }, { air: null }))).toEqual([
        [AlertType.FOG, AlertLevel.WARNING],
      ]);
    });
  });

  describe('messages', () => {
    it('writes English and Roman Urdu, with the measured value and advice', () => {
      const [fog] = service.buildAlerts(reading({ visibilityM: 400 }));
      expect(fog).toEqual({
        type: AlertType.FOG,
        level: AlertLevel.WARNING,
        message:
          'Dense fog (visibility 400 m). Drive slowly with low-beam lights and keep a long gap.',
        messageUrdu:
          'Ghani dhund (nazar 400 meter). Ahista chalayein, low-beam lights on rakhein aur fasla zyada rakhein.',
        expectedAt: null,
      });
    });

    it('tells people to avoid travel when it is DANGER', () => {
      const [rain] = service.buildAlerts(
        reading({ weatherCode: 96, precipitationMmPerHour: 8 }),
      );
      expect(rain.message).toBe(
        'Thunderstorm with hail (8 mm/h). Roads may flood and braking takes longer; avoid underpasses. Avoid travel unless necessary.',
      );
      expect(rain.messageUrdu).toContain('Olay aur toofan (8 mm fi ghanta)');
      expect(rain.messageUrdu).toContain('Zaroori na ho to safar na karein.');
    });

    it('shows both smog numbers', () => {
      const [smog] = service.buildAlerts(
        reading({}, { air: { usAqi: 182, pm25: 98.4 } }),
      );
      expect(smog.message).toContain(
        'Smog: unhealthy air (US AQI 182, PM2.5 98.4 µg/m³)',
      );
      expect(smog.messageUrdu).toContain(
        'Smog: hawa sehat ke liye nuqsandeh hai',
      );
    });
  });

  describe('the next 12 hours', () => {
    it('gives INFO with the time for a hazard that is only forecast (first hour only)', () => {
      const alerts = service.buildAlerts(
        reading(
          {},
          { hours: [{}, { visibilityM: 600 }, { visibilityM: 300 }] },
        ),
      );
      expect(alerts).toEqual([
        {
          type: AlertType.FOG,
          level: AlertLevel.INFO,
          message:
            'Dense fog (visibility 600 m) expected around 10:00. Plan your trip early.',
          messageUrdu:
            '10:00 baje ke qareeb ghani dhund (nazar 600 meter) ka imkaan hai. Safar pehle se plan karein.',
          expectedAt: '2026-12-15T10:00',
        },
      ]);
    });

    it('does not repeat a hazard as INFO when it is already happening now', () => {
      const alerts = service.buildAlerts(
        reading({ visibilityM: 700 }, { hours: [{ visibilityM: 100 }] }),
      );
      expect(alerts.map((a) => [a.type, a.level])).toEqual([
        [AlertType.FOG, AlertLevel.WARNING],
      ]);
    });

    it('sorts the alerts worst first: DANGER, WARNING, INFO', () => {
      const alerts = service.buildAlerts(
        reading(
          { windKmh: 80 }, // DANGER now
          {
            air: { usAqi: 160, pm25: 70 }, // WARNING now
            hours: [{ precipitationMmPerHour: 7 }], // INFO later
          },
        ),
      );
      expect(alerts.map((a) => [a.type, a.level])).toEqual([
        [AlertType.WIND, AlertLevel.DANGER],
        [AlertType.SMOG, AlertLevel.WARNING],
        [AlertType.RAIN, AlertLevel.INFO],
      ]);
    });
  });

  describe('alertsFor (one point)', () => {
    const blueArea = { lat: 33.7108, lng: 73.0612 };

    it('asks the injected provider and builds the alerts', async () => {
      weather.getWeather.mockResolvedValue(reading({ visibilityM: 400 }));

      const result = await service.alertsFor(blueArea);

      expect(weather.getWeather).toHaveBeenCalledWith(blueArea);
      expect(result.source).toBe('open-meteo');
      expect(result.alerts.map((a) => a.type)).toEqual([AlertType.FOG]);
    });

    it('returns { alerts: [], source: "unavailable" } instead of an error when Open-Meteo fails', async () => {
      weather.getWeather.mockRejectedValue(new Error('timeout'));

      await expect(service.alertsFor(blueArea)).resolves.toEqual({
        alerts: [],
        source: 'unavailable',
      });
    });
  });

  describe('routeAlerts', () => {
    const points = [
      { lat: 33.7108, lng: 73.0612 }, // clear
      { lat: 33.6518, lng: 73.0826 }, // fog 150 m (DANGER) + wind (WARNING)
      { lat: 33.5972, lng: 73.0538 }, // Open-Meteo fails here
    ];

    it('gives the worst alert per point and the worst level overall', async () => {
      weather.getWeather.mockImplementation(({ lat }: { lat: number }) => {
        if (lat === points[0].lat) return Promise.resolve(reading());
        if (lat === points[1].lat) {
          return Promise.resolve(reading({ visibilityM: 150, windKmh: 60 }));
        }
        return Promise.reject(new Error('HTTP 503'));
      });

      const result = await service.routeAlerts(points);

      expect(result.source).toBe('partial'); // one point could not be checked
      expect(result.overallLevel).toBe(AlertLevel.DANGER);
      expect(
        result.points.map((p) => [p.source, p.alert?.type, p.alert?.level]),
      ).toEqual([
        ['open-meteo', undefined, undefined],
        ['open-meteo', AlertType.FOG, AlertLevel.DANGER],
        ['unavailable', undefined, undefined],
      ]);
      expect(result.points[2]).toEqual({
        ...points[2],
        source: 'unavailable',
        alert: null,
      });
    });

    it('overall level is null when the whole route is clear', async () => {
      weather.getWeather.mockResolvedValue(reading());
      const result = await service.routeAlerts(points);
      expect(result).toMatchObject({
        source: 'open-meteo',
        overallLevel: null,
      });
    });

    it('is "unavailable" (not an error) when no point could be checked', async () => {
      weather.getWeather.mockRejectedValue(new Error('offline'));
      const result = await service.routeAlerts(points);
      expect(result.source).toBe('unavailable');
      expect(result.overallLevel).toBeNull();
      expect(result.points.every((p) => p.alert === null)).toBe(true);
    });
  });
});
