// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { LocationDto } from '../../geo/location.dto';
import { MAX_ROUTE_POINTS } from '../weather.constants';

// Body of POST /api/weather/route-alerts: the points along a trip.
// Each point REUSES LocationDto (Day 3): a JSON number inside the twin cities.
// @ValidateNested + @Type: class-transformer turns each { lat, lng } into a
// LocationDto, so its own @IsNumber / @IsInServiceArea rules run too.
export class RouteAlertsDto {
  @ApiProperty({
    type: [LocationDto],
    minItems: 1,
    maxItems: MAX_ROUTE_POINTS,
    description: `1 to ${MAX_ROUTE_POINTS} points along the route`,
    example: [
      { lat: 33.7108, lng: 73.0612 }, // Blue Area
      { lat: 33.6518, lng: 73.0826 }, // Faizabad
      { lat: 33.5972, lng: 73.0538 }, // Saddar, Rawalpindi
    ],
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'points must contain at least 1 point' })
  @ArrayMaxSize(MAX_ROUTE_POINTS, {
    message: `points can contain at most ${MAX_ROUTE_POINTS} points`,
  })
  @ValidateNested({ each: true })
  @Type(() => LocationDto)
  points: LocationDto[];
}
