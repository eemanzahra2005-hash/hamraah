// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { AlertsService } from './alerts.service';
import { OpenMeteoWeatherService } from './open-meteo-weather.service';
import { WEATHER_SERVICE } from './weather.constants';
import { WeatherController } from './weather.controller';

// Day 6: weather alerts. No database: everything comes from Open-Meteo.
@Module({
  controllers: [WeatherController],
  providers: [
    // Custom provider with a token (like OCR_SERVICE): AlertsService asks
    // for WEATHER_SERVICE and gets Open-Meteo. Another weather API (or a
    // fake one in tests) is swapped in by changing only this line.
    { provide: WEATHER_SERVICE, useClass: OpenMeteoWeatherService },
    AlertsService,
  ],
  // Other modules can use the alerts later (e.g. a warning when booking)
  exports: [AlertsService],
})
export class WeatherModule {}
