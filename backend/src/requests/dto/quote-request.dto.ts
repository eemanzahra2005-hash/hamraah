// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty, getSchemaPath } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsDefined,
  IsEnum,
  IsObject,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { ServiceCode } from '../../common/enums';
import { toUpperCase } from '../../common/validation';
import { LocationDto } from '../../geo/location.dto';
import {
  BatteryDetailsDto,
  detailsClassFor,
  FuelDetailsDto,
  MechanicDetailsDto,
  type RequestDetailsDto,
  TowingDetailsDto,
  TyreDetailsDto,
} from './request-details.dto';

// DTO for POST /api/requests/quote: "how much, and who can come?"
// lat / lng (inside Islamabad/Rawalpindi) are inherited from LocationDto.
export class QuoteRequestDto extends LocationDto {
  @ApiProperty({
    format: 'uuid',
    description: 'One of my vehicles, from GET /api/vehicles/my',
  })
  @IsUUID('all', {
    message: 'vehicleId must be the id of one of your vehicles',
  })
  vehicleId: string;

  @ApiProperty({ enum: ServiceCode, example: ServiceCode.FUEL })
  @Transform(toUpperCase)
  @IsEnum(ServiceCode, {
    message: `serviceCode must be one of: ${Object.values(ServiceCode).join(', ')}`,
  })
  serviceCode: ServiceCode;

  // POLYMORPHIC nested DTO: the class depends on serviceCode.
  // @Type receives the raw JSON body as "object", so it can read the
  // serviceCode next to "details" and return FuelDetailsDto, TyreDetailsDto...
  // @ValidateNested then validates "details" with that class's rules.
  @ApiProperty({
    description:
      'Depends on serviceCode. FUEL: litres (2-10) + fuelType. TYRE: tyrePosition, ' +
      'tubeType, problem. MECHANIC: problem + notes. BATTERY: batteryService. ' +
      'TOWING: dropOffAddress, dropOffLat, dropOffLng.',
    oneOf: [
      { $ref: getSchemaPath(FuelDetailsDto) },
      { $ref: getSchemaPath(TyreDetailsDto) },
      { $ref: getSchemaPath(MechanicDetailsDto) },
      { $ref: getSchemaPath(BatteryDetailsDto) },
      { $ref: getSchemaPath(TowingDetailsDto) },
    ],
  })
  @IsDefined({
    message: 'details is required (its fields depend on serviceCode)',
  })
  @IsObject({ message: 'details must be an object' })
  @ValidateNested()
  @Type((options) => detailsClassFor(options?.object?.serviceCode))
  details: RequestDetailsDto;
}
