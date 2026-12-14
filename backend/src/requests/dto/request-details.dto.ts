// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 4: the "details" object of a quote / request is DIFFERENT for each
// service. One DTO class per service; @Type() in QuoteRequestDto picks the
// class from serviceCode, then @ValidateNested() checks it, and whitelist +
// forbidNonWhitelisted refuse fields that belong to another service.
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsNumber, IsString, Length, Max, Min } from 'class-validator';
import {
  BatteryService,
  FuelType,
  MechanicProblem,
  ServiceCode,
  TubeType,
  TyrePosition,
  TyreProblem,
} from '../../common/enums';
import { toUpperCase, trim } from '../../common/validation';
import { IsInServiceArea } from '../../geo/is-in-service-area.validator';

const oneOf = (values: object) => Object.values(values).join(', ');

export const MIN_FUEL_LITRES = 2;
export const MAX_FUEL_LITRES = 10;

// FUEL: litres 2-10. fuelType must match the vehicle: checked in
// RequestsService, because the vehicle comes from the database.
export class FuelDetailsDto {
  @ApiProperty({
    example: 3,
    minimum: MIN_FUEL_LITRES,
    maximum: MAX_FUEL_LITRES,
  })
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Min(MIN_FUEL_LITRES)
  @Max(MAX_FUEL_LITRES)
  litres: number;

  @ApiProperty({
    enum: FuelType,
    description: 'Must be the fuel of the chosen vehicle',
  })
  @Transform(toUpperCase)
  @IsEnum(FuelType, { message: `fuelType must be one of: ${oneOf(FuelType)}` })
  fuelType: FuelType;
}

// TYRE: which tyre, tube or tubeless, and what happened.
// (FRONT / REAR for bikes, the four corners for cars: checked in the service)
export class TyreDetailsDto {
  @ApiProperty({ enum: TyrePosition, example: TyrePosition.REAR_LEFT })
  @Transform(toUpperCase)
  @IsEnum(TyrePosition, {
    message: `tyrePosition must be one of: ${oneOf(TyrePosition)}`,
  })
  tyrePosition: TyrePosition;

  @ApiProperty({ enum: TubeType, example: TubeType.TUBELESS })
  @Transform(toUpperCase)
  @IsEnum(TubeType, { message: `tubeType must be one of: ${oneOf(TubeType)}` })
  tubeType: TubeType;

  @ApiProperty({ enum: TyreProblem, example: TyreProblem.PUNCTURE })
  @Transform(toUpperCase)
  @IsEnum(TyreProblem, {
    message: `problem must be one of: ${oneOf(TyreProblem)}`,
  })
  problem: TyreProblem;
}

// MECHANIC: the kind of problem + the customer's own description
export class MechanicDetailsDto {
  @ApiProperty({ enum: MechanicProblem, example: MechanicProblem.OVERHEATING })
  @Transform(toUpperCase)
  @IsEnum(MechanicProblem, {
    message: `problem must be one of: ${oneOf(MechanicProblem)}`,
  })
  problem: MechanicProblem;

  @ApiProperty({
    example:
      'Temperature needle went to red near Zero Point, steam from the bonnet',
    minLength: 5,
    maxLength: 500,
  })
  @Transform(trim)
  @IsString()
  @Length(5, 500)
  notes: string;
}

// BATTERY: jump-start or replacement
export class BatteryDetailsDto {
  @ApiProperty({
    enum: BatteryService,
    example: BatteryService.JUMP_START,
    description: 'REPLACEMENT: the new battery is paid separately',
  })
  @Transform(toUpperCase)
  @IsEnum(BatteryService, {
    message: `batteryService must be one of: ${oneOf(BatteryService)}`,
  })
  batteryService: BatteryService;
}

// TOWING: where the vehicle should be taken (inside Islamabad/Rawalpindi)
export class TowingDetailsDto {
  @ApiProperty({
    example: 'Capital Auto Care Workshop, I-8 Markaz',
    minLength: 5,
    maxLength: 255,
  })
  @Transform(trim)
  @IsString()
  @Length(5, 255)
  dropOffAddress: string;

  @ApiProperty({ example: 33.6672 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @IsInServiceArea('lat')
  dropOffLat: number;

  @ApiProperty({ example: 73.0768 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @IsInServiceArea('lng')
  dropOffLng: number;
}

// Used when serviceCode is missing or unknown. It has no fields, so the
// serviceCode error is the one the customer sees and fixes first.
export class UnknownServiceDetailsDto {}

export type RequestDetailsDto =
  | FuelDetailsDto
  | TyreDetailsDto
  | MechanicDetailsDto
  | BatteryDetailsDto
  | TowingDetailsDto;

export const DETAILS_DTO_BY_SERVICE: Record<
  ServiceCode,
  new () => RequestDetailsDto
> = {
  [ServiceCode.FUEL]: FuelDetailsDto,
  [ServiceCode.TYRE]: TyreDetailsDto,
  [ServiceCode.MECHANIC]: MechanicDetailsDto,
  [ServiceCode.BATTERY]: BatteryDetailsDto,
  [ServiceCode.TOWING]: TowingDetailsDto,
};

// "fuel" -> FuelDetailsDto. Receives the RAW serviceCode from the JSON body
// (before @Transform ran), so it upper-cases it itself.
export function detailsClassFor(serviceCode: unknown): new () => object {
  const code =
    typeof serviceCode === 'string' ? serviceCode.trim().toUpperCase() : '';
  return (
    DETAILS_DTO_BY_SERVICE[code as ServiceCode] ?? UnknownServiceDetailsDto
  );
}
