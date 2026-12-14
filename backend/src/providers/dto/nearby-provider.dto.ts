// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty } from '@nestjs/swagger';
import {
  PartnerType,
  ProviderVehicleType,
  ServiceCode,
} from '../../common/enums';

// Response shape of the PUBLIC route GET /api/providers/nearby.
// Only safe fields: no CNIC, documents, email or phone, and the position is
// rounded to about 100 m, so anonymous visitors cannot track a provider.
// (Used for the Swagger docs and as the TypeScript type of each row.)
export class NearbyPartnerDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'PSO Blue Area Service Station' })
  businessName: string;

  @ApiProperty({ enum: PartnerType })
  type: PartnerType;
}

export class NearbyProviderDto {
  @ApiProperty({ format: 'uuid', description: 'Provider profile id' })
  id: string;

  @ApiProperty({ example: 'Usman Ghani' })
  name: string;

  @ApiProperty({ enum: ProviderVehicleType })
  vehicleType: ProviderVehicleType;

  @ApiProperty({
    enum: ServiceCode,
    isArray: true,
    example: [ServiceCode.FUEL],
  })
  services: ServiceCode[];

  @ApiProperty({ type: NearbyPartnerDto, nullable: true })
  partner: NearbyPartnerDto | null;

  @ApiProperty({ example: 4.8 })
  ratingAvg: number;

  @ApiProperty({ example: 126 })
  ratingCount: number;

  @ApiProperty({
    example: 33.712,
    description: 'Rounded to 3 decimals (~100 m)',
  })
  lat: number;

  @ApiProperty({
    example: 73.058,
    description: 'Rounded to 3 decimals (~100 m)',
  })
  lng: number;

  @ApiProperty({
    example: 0.32,
    description: 'Straight-line distance (Haversine)',
  })
  distanceKm: number;
}
