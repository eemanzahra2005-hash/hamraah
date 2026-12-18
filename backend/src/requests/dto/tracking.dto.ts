// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 9: live tracking. Request bodies (checked by the global
// ValidationPipe) and response shapes (for Swagger).
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNumber, IsOptional, Max, Min } from 'class-validator';
import { RequestStatus } from '../../common/enums';
import { LocationDto } from '../../geo/location.dto';

// PATCH /api/requests/:id/location
// "extends LocationDto" = the lat / lng fields WITH their validators
// (a number, inside Islamabad/Rawalpindi): the same rule as the Day 3
// LocationDto and the ParseCoordinatePipe of GET /providers/nearby.
export class TrackLocationDto extends LocationDto {
  @ApiPropertyOptional({
    example: 135,
    minimum: 0,
    maximum: 360,
    description:
      'Direction of travel in degrees (0 = north, 90 = east), from the phone GPS. Left out: worked out from the last two positions.',
  })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  @Max(360)
  heading?: number;
}

// POST /api/requests/:id/demo/simulate
export class StartSimulationDto {
  @ApiPropertyOptional({
    default: true,
    description:
      'Also move the status like a real provider: ACCEPTED -> ON_THE_WAY at the start, ON_THE_WAY -> ARRIVED at the end',
  })
  @IsOptional()
  @IsBoolean()
  autoStatus?: boolean;
}

// ---------- Responses (Swagger) ----------

export class ProviderPositionDto {
  @ApiProperty({ example: 33.7121 }) lat: number;
  @ApiProperty({ example: 73.0583 }) lng: number;
  @ApiProperty({ example: 135, nullable: true }) heading: number | null;
  @ApiProperty({ nullable: true, description: 'When it was sent' })
  at: Date | null;
}

export class TrackingEventDto {
  @ApiProperty() requestId: string;
  @ApiProperty() providerId: string;
  @ApiProperty({ example: 33.7121 }) lat: number;
  @ApiProperty({ example: 73.0583 }) lng: number;
  @ApiProperty({ example: 135, nullable: true }) heading: number | null;
  @ApiProperty() at: Date;
  @ApiProperty({ example: 1.4, description: 'Road km left' })
  distanceKm: number;
  @ApiProperty({ example: 4, description: '0 once arrived' })
  etaMinutes: number;
  @ApiProperty({ description: 'Closer than 300 m' }) nearby: boolean;
  @ApiProperty({
    example: 12,
    nullable: true,
    description: 'Route segment the provider is on (null = off the route)',
  })
  pathIndex: number | null;
  @ApiProperty({ enum: ['osrm', 'haversine'], nullable: true })
  source: 'osrm' | 'haversine' | null;
  @ApiProperty({ description: 'Sent by the demo simulation' })
  simulated: boolean;
}

export class TrackingRouteDto {
  @ApiProperty() requestId: string;
  @ApiProperty({ enum: RequestStatus }) status: RequestStatus;
  @ApiProperty({ example: { lat: 33.7077, lng: 73.0498 } })
  customer: { lat: number; lng: number };
  @ApiProperty({ type: ProviderPositionDto }) provider: ProviderPositionDto;
  @ApiProperty({
    example: [
      [33.7121, 73.0583],
      [33.7099, 73.0541],
      [33.7077, 73.0498],
    ],
    description:
      'The road line as [lat, lng] points, provider -> customer (empty once arrived)',
  })
  path: [number, number][];
  @ApiProperty({ example: 1.72, nullable: true, description: 'Whole route' })
  routeDistanceKm: number | null;

  @ApiProperty({ example: 3, nullable: true, description: 'Whole route' })
  routeDurationMinutes: number | null;

  @ApiProperty({ example: 1.4 }) distanceKm: number;
  @ApiProperty({ example: 3 }) etaMinutes: number;
  @ApiProperty() nearby: boolean;
  @ApiProperty({ nullable: true }) pathIndex: number | null;
  @ApiProperty({ enum: ['osrm', 'haversine'], nullable: true })
  source: 'osrm' | 'haversine' | null;
}
