// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 6: reading Open-Meteo's answer, the 15-minute cache and failures.
// Global fetch is a jest mock, so the internet is never used.
import { OpenMeteoWeatherService } from './open-meteo-weather.service';
import { WEATHER_CACHE_TTL_MS } from './weather.constants';

// A fake fetch Response
const okResponse = (body: unknown) =>
  ({ ok: true, status: 200, json: () => Promise.resolve(body) }) as Response;

// 14 hours from 08:00 to 21:00, the way Open-Meteo sends them (one array per field)
const hours = Array.from({ length: 14 }, (_, i) => i + 8);
const forecastBody = {
  current: {
    time: '2026-12-15T08:30',
    interval: 900, // the values cover the last 15 minutes
    visibility: 800,
    precipitation: 1.5, // mm in 15 minutes = 6 mm per hour
    weather_code: 45,
    wind_speed_10m: 12.4,
  },
  hourly: {
    time: hours.map((h) => `2026-12-15T${String(h).padStart(2, '0')}:00`),
    visibility: hours.map((h) => h * 100),
    precipitation: hours.map(() => 0),
    weather_code: hours.map(() => 3),
    wind_speed_10m: hours.map(() => 10),
  },
};
const airBody = { current: { pm2_5: 80.2, us_aqi: 164 } };

const blueArea = { lat: 33.7108, lng: 73.0612 };
const nearBlueArea = { lat: 33.7121, lng: 73.0583 }; // also "33.71,73.06"

describe('OpenMeteoWeatherService', () => {
  let service: OpenMeteoWeatherService;
  let fetchMock: jest.SpyInstance;
  const urls = () => fetchMock.mock.calls.map((call) => String(call[0]));

  // Both Open-Meteo servers answer normally
  const answerNormally = () =>
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(
        okResponse(url.includes('air-quality') ? airBody : forecastBody),
      ),
    );

  beforeEach(() => {
    service = new OpenMeteoWeatherService(); // a fresh, empty cache
    fetchMock = jest.spyOn(global, 'fetch');
    jest.spyOn(service['logger'], 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('reads both APIs at the rounded point and turns them into one reading', async () => {
    answerNormally();

    const reading = await service.getWeather(blueArea);

    expect(urls()).toHaveLength(2);
    expect(urls()[0]).toContain(
      'api.open-meteo.com/v1/forecast?latitude=33.71&longitude=73.06',
    );
    expect(urls()[0]).toContain('forecast_hours=13');
    expect(urls()[0]).toContain('timezone=Asia%2FKarachi');
    expect(urls()[1]).toContain(
      'air-quality-api.open-meteo.com/v1/air-quality?latitude=33.71',
    );
    // every call has a timeout signal
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);

    expect(reading.source).toBe('open-meteo');
    expect(reading.current).toEqual({
      time: '2026-12-15T08:30',
      visibilityM: 800,
      precipitationMmPerHour: 6, // 1.5 mm in 15 min x 4
      weatherCode: 45,
      windKmh: 12.4,
    });
    // 08:00 is already past: the 12 hours are 09:00 to 20:00
    expect(reading.next12Hours).toHaveLength(12);
    expect(reading.next12Hours[0]).toEqual({
      time: '2026-12-15T09:00',
      visibilityM: 900,
      precipitationMmPerHour: 0,
      weatherCode: 3,
      windKmh: 10,
    });
    expect(reading.next12Hours[11].time).toBe('2026-12-15T20:00');
    expect(reading.air).toEqual({ pm25: 80.2, usAqi: 164 });
  });

  it('caches by rounded point for 15 minutes (and shares a call that is still running)', async () => {
    answerNormally();
    const start = Date.now();
    jest.spyOn(Date, 'now').mockReturnValue(start);

    // Two points ~300 m apart, asked at the same time: ONE pair of calls
    await Promise.all([
      service.getWeather(blueArea),
      service.getWeather(nearBlueArea),
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // 14 minutes later: still from the cache
    jest
      .spyOn(Date, 'now')
      .mockReturnValue(start + WEATHER_CACHE_TTL_MS - 60_000);
    await service.getWeather(blueArea);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // After 15 minutes: asked again
    jest.spyOn(Date, 'now').mockReturnValue(start + WEATHER_CACHE_TTL_MS + 1);
    await service.getWeather(blueArea);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('rejects when the weather server fails, and does not cache the failure', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 503 } as Response);
    await expect(service.getWeather(blueArea)).rejects.toThrow('HTTP 503');

    answerNormally();
    await expect(service.getWeather(blueArea)).resolves.toMatchObject({
      source: 'open-meteo',
    });
    expect(fetchMock).toHaveBeenCalledTimes(4); // tried again, not cached
  });

  it('still gives the weather when only the air-quality server fails', async () => {
    fetchMock.mockImplementation((url: string) =>
      url.includes('air-quality')
        ? Promise.reject(new Error('The operation was aborted due to timeout'))
        : Promise.resolve(okResponse(forecastBody)),
    );

    const reading = await service.getWeather(blueArea);

    expect(reading.air).toBeNull(); // no smog check this time
    expect(reading.current.visibilityM).toBe(800);
    // an incomplete answer is not cached: the next request tries again
    await service.getWeather(blueArea);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
