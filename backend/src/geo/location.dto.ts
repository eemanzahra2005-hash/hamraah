// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty } from '@nestjs/swagger';
import { IsNumber } from 'class-validator';
import { IsInServiceArea } from './is-in-service-area.validator';
import { SERVICE_AREA } from './service-area';

// A map position inside Islamabad/Rawalpindi. Reused by:
// - RegisterPartnerDto (where the pump / workshop is), through IntersectionType
// - PATCH /api/providers/me/location (where the provider is right now)
// JSON numbers only: "33.71" as text is refused with "lat must be a number".
export class LocationDto {
  @ApiProperty({
    example: 33.7108,
    minimum: SERVICE_AREA.minLat,
    maximum: SERVICE_AREA.maxLat,
    description: 'Latitude inside Islamabad/Rawalpindi',
  })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @IsInServiceArea('lat')
  lat: number;

  @ApiProperty({
    example: 73.0612,
    minimum: SERVICE_AREA.minLng,
    maximum: SERVICE_AREA.maxLng,
    description: 'Longitude inside Islamabad/Rawalpindi',
  })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @IsInServiceArea('lng')
  lng: number;
}
