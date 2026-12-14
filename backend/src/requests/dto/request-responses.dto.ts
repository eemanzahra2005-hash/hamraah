// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Response shapes for Swagger (@ApiOkResponse({ type })) and as TypeScript
// types of what the services return.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  FuelType,
  PartnerType,
  ProviderVehicleType,
  RequestStatus,
  ServiceCode,
} from '../../common/enums';
import type { PriceLineCode } from '../../pricing/pricing-strategy.interface';

export class PriceLineDto {
  @ApiProperty({ example: 'DISTANCE' })
  code: PriceLineCode;

  @ApiProperty({ example: 'Travel 1.72 km x PKR 30/km' })
  label: string;

  @ApiPropertyOptional({ example: 1.72 })
  quantity?: number;

  @ApiPropertyOptional({ example: 30 })
  unitPrice?: number;

  @ApiProperty({ example: 51.6 })
  amount: number;
}

export class PriceDto {
  @ApiProperty({ type: PriceLineDto, isArray: true })
  breakdown: PriceLineDto[];

  @ApiProperty({ example: 1149.55, description: 'PKR' })
  total: number;
}

export class QuotePumpDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'PSO Blue Area Service Station' })
  businessName: string;
  @ApiProperty({ example: 'Blue Area' }) area: string;
  @ApiProperty({ example: 'Jinnah Avenue, Blue Area, Islamabad' })
  address: string;
  @ApiProperty({ example: 33.7108 }) lat: number;
  @ApiProperty({ example: 73.0612 }) lng: number;
}

export class QuotePartnerDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Capital Auto Care Workshop' }) businessName: string;
  @ApiProperty({ enum: PartnerType }) type: PartnerType;
}

export class QuoteProviderDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Send as preferredProviderId to book this provider',
  })
  providerId: string;

  @ApiProperty({ example: 'Usman Ghani' }) name: string;
  @ApiProperty({ enum: ProviderVehicleType }) vehicleType: ProviderVehicleType;
  @ApiProperty({ example: 4.8 }) ratingAvg: number;
  @ApiProperty({ example: 126 }) ratingCount: number;

  @ApiProperty({ example: 1.72, description: 'Road distance to you' })
  distanceKm: number;

  @ApiProperty({ example: 3 }) etaMinutes: number;

  @ApiProperty({ example: 'osrm', enum: ['osrm', 'haversine'] })
  routeSource: 'osrm' | 'haversine';

  @ApiProperty({ type: QuotePartnerDto, nullable: true })
  partner: QuotePartnerDto | null;

  @ApiPropertyOptional({
    type: QuotePumpDto,
    description: 'FUEL only: the partner petrol pump the fuel comes from',
  })
  pump?: QuotePumpDto;

  @ApiProperty({ type: PriceDto }) price: PriceDto;
}

export class QuoteVehicleDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Suzuki' }) make: string;
  @ApiProperty({ example: 'Alto' }) model: string;
  @ApiProperty({ enum: FuelType }) fuelType: FuelType;
  @ApiProperty({ example: 'ICT-AQB-482' }) plateNumber: string;
}

export class QuoteServiceDto {
  @ApiProperty({ enum: ServiceCode }) code: ServiceCode;
  @ApiProperty({ example: 'Fuel Delivery' }) name: string;
}

export class QuoteResponseDto {
  @ApiProperty({ type: QuoteServiceDto }) service: QuoteServiceDto;
  @ApiProperty({ type: QuoteVehicleDto }) vehicle: QuoteVehicleDto;

  @ApiProperty({
    example: { litres: 3, fuelType: 'PETROL' },
    description: 'The validated details (TOWING also gets towDistanceKm)',
  })
  details: object;

  @ApiProperty() quotedAt: Date;

  @ApiProperty({
    example: 15,
    description: 'Providers farther than this are not shown',
  })
  radiusKm: number;

  @ApiProperty({
    type: QuoteProviderDto,
    isArray: true,
    description: 'At most 5, best first',
  })
  providers: QuoteProviderDto[];

  @ApiProperty({
    example: '3 providers can help you. Prices are fixed when you book.',
  })
  message: string;
}

export class TrackProviderDto {
  @ApiProperty({ example: 'Usman' }) firstName: string;
  @ApiProperty({ enum: ProviderVehicleType }) vehicleType: ProviderVehicleType;

  @ApiProperty({
    nullable: true,
    example: { lat: 33.7121, lng: 73.0583 },
    description: 'Only while the job is running',
  })
  location: { lat: number; lng: number } | null;
}

// GET /api/track/:shareToken: what family members may see. No customer
// name, phone, address or OTP.
export class TrackResponseDto {
  @ApiProperty({ enum: RequestStatus }) status: RequestStatus;
  @ApiProperty({ example: 'Fuel Delivery' }) service: string;
  @ApiProperty({ type: TrackProviderDto, nullable: true })
  provider: TrackProviderDto | null;

  @ApiProperty({
    example: 4,
    nullable: true,
    description: 'Minutes until the provider arrives (0 once arrived)',
  })
  etaMinutes: number | null;

  @ApiProperty() updatedAt: Date;

  @ApiProperty({
    nullable: true,
    description:
      'The link stops working 2 hours after completion / cancellation',
  })
  linkExpiresAt: Date | null;
}
