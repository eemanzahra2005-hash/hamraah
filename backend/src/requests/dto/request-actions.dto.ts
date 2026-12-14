// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Small DTOs for the actions on one request (cancel, reject, status, OTP)
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { RequestStatus } from '../../common/enums';
import { toUpperCase, trim } from '../../common/validation';
import { PROVIDER_STEPS, type ProviderStep } from '../request-state-machine';
import { MAX_FUEL_LITRES } from './request-details.dto';

// POST /api/requests/:id/cancel (customer): a reason is REQUIRED
export class CancelRequestDto {
  @ApiProperty({
    example: 'My brother arrived with a spare can of petrol',
    minLength: 3,
    maxLength: 300,
  })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'reason is required to cancel' })
  @Length(3, 300)
  reason: string;
}

// POST /api/requests/:id/reject (provider): the reason is optional
export class RejectOfferDto {
  @ApiPropertyOptional({
    example: 'Low on fuel myself, going back to the pump',
    maxLength: 300,
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(300)
  reason?: string;
}

// PATCH /api/requests/:id/status (provider): only the provider's own steps.
// ACCEPTED has its own route (/accept), and CANCELLED is the customer's.
export class UpdateRequestStatusDto {
  @ApiProperty({ enum: PROVIDER_STEPS, example: RequestStatus.ON_THE_WAY })
  @Transform(toUpperCase)
  @IsIn(PROVIDER_STEPS, {
    message: `status must be one of: ${PROVIDER_STEPS.join(', ')}`,
  })
  status: ProviderStep;

  @ApiPropertyOptional({
    example: 2.5,
    minimum: 0.5,
    maximum: MAX_FUEL_LITRES,
    description:
      'FUEL with COMPLETED only: litres actually delivered (at most the litres ordered). The price is recalculated.',
  })
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Min(0.5)
  @Max(MAX_FUEL_LITRES)
  litresDelivered?: number;
}

// POST /api/requests/:id/verify-otp (provider): the code the customer reads out
export class VerifyOtpDto {
  @ApiProperty({
    example: '4821',
    description: 'The 4-digit code shown in the customer app',
  })
  @Transform(trim)
  @IsString()
  @Matches(/^\d{4}$/, {
    message: 'otp must be the 4-digit code from the customer',
  })
  otp: string;
}
