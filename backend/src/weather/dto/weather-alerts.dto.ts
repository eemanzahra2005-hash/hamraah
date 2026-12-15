// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty } from '@nestjs/swagger';
import { AlertLevel, AlertType } from '../weather.constants';

// Response shapes of the weather routes. They are classes (not interfaces)
// only so that Swagger can read their @ApiProperty() and show the schema;
// AlertsService returns plain objects of the same shape.

export class WeatherAlertDto {
  @ApiProperty({ enum: AlertType, example: AlertType.FOG })
  type: AlertType;

  @ApiProperty({
    enum: AlertLevel,
    example: AlertLevel.WARNING,
    description:
      'INFO = expected in the next 12 hours, WARNING = now, DANGER = now and severe',
  })
  level: AlertLevel;

  @ApiProperty({
    example:
      'Dense fog (visibility 400 m). Drive slowly with low-beam lights and keep a long gap.',
  })
  message: string;

  @ApiProperty({
    description: 'The same message in Roman Urdu',
    example:
      'Ghani dhund (nazar 400 meter). Ahista chalayein, low-beam lights on rakhein aur fasla zyada rakhein.',
  })
  messageUrdu: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: null,
    description:
      'null = happening now; otherwise the Pakistan time it is expected, e.g. 2026-12-15T18:00',
  })
  expectedAt: string | null;
}

export class WeatherAlertsDto {
  @ApiProperty({
    example: 'open-meteo',
    description:
      '"unavailable" when Open-Meteo did not answer: alerts is then empty (no error)',
  })
  source: string;

  @ApiProperty({
    type: [WeatherAlertDto],
    description: 'Worst first. Empty = nothing to warn about',
  })
  alerts: WeatherAlertDto[];
}

export class RoutePointAlertDto {
  @ApiProperty({ example: 33.7108 })
  lat: number;

  @ApiProperty({ example: 73.0612 })
  lng: number;

  @ApiProperty({ example: 'open-meteo' })
  source: string;

  @ApiProperty({
    type: () => WeatherAlertDto,
    nullable: true,
    description: 'The worst alert at this point (null = none)',
  })
  alert: WeatherAlertDto | null;
}

export class RouteAlertsResultDto {
  @ApiProperty({
    enum: ['open-meteo', 'partial', 'unavailable'],
    example: 'open-meteo',
    description:
      'partial = some points could not be checked; unavailable = none could',
  })
  source: string;

  @ApiProperty({
    enum: AlertLevel,
    nullable: true,
    example: AlertLevel.WARNING,
    description: 'The worst level on the whole route (null = all clear)',
  })
  overallLevel: AlertLevel | null;

  @ApiProperty({ type: [RoutePointAlertDto] })
  points: RoutePointAlertDto[];
}
