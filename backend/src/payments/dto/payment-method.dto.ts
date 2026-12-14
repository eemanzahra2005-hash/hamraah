// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsCreditCard,
  IsEnum,
  IsIn,
  IsNumber,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { PaymentMethod } from '../../common/enums';
import {
  normalisePhone,
  PK_MOBILE_MESSAGE,
  PK_MOBILE_REGEX,
  toUpperCase,
  trim,
} from '../../common/validation';
import {
  GATEWAY_METHODS,
  type GatewayMethod,
} from '../gateway/payment-gateway.interface';
import { MAX_TOP_UP_PKR, MIN_TOP_UP_PKR } from '../wallet-math';

type WithMethod = { method?: PaymentMethod };

// The extra field each gateway method needs. @ValidateIf (conditional
// validation, like the reject reason of Day 3) checks cardNumber ONLY for
// CARD and mobileNumber ONLY for JAZZCASH / EASYPAISA.
// Shared by PayDto and TopUpDto through inheritance.
export class PaymentMethodDetailsDto {
  @ApiPropertyOptional({
    example: '4242 4242 4242 4242',
    description:
      'CARD only (Luhn-checked). Used for this payment and never stored. The test card 4000 0000 0000 0002 is declined.',
  })
  @ValidateIf((dto: WithMethod) => dto.method === PaymentMethod.CARD)
  @Transform(trim)
  @IsCreditCard({ message: 'cardNumber must be a valid card number' })
  cardNumber?: string;

  @ApiPropertyOptional({
    example: '03001234567',
    description: 'JAZZCASH / EASYPAISA only: the mobile account',
  })
  @ValidateIf(
    (dto: WithMethod) =>
      dto.method === PaymentMethod.JAZZCASH ||
      dto.method === PaymentMethod.EASYPAISA,
  )
  @Transform(normalisePhone)
  @Matches(PK_MOBILE_REGEX, { message: PK_MOBILE_MESSAGE })
  mobileNumber?: string;
}

// POST /api/payments/requests/:id/pay. There is NO amount field: the server
// works out what is due, so a customer cannot pay PKR 1 for a PKR 1,000 job.
export class PayDto extends PaymentMethodDetailsDto {
  @ApiProperty({
    enum: PaymentMethod,
    example: PaymentMethod.WALLET,
    description:
      'CASH = paid to the provider, who confirms it; WALLET = from my Hamraah wallet; CARD / JAZZCASH / EASYPAISA = through the payment gateway',
  })
  @Transform(toUpperCase)
  @IsEnum(PaymentMethod, {
    message: `method must be one of: ${Object.values(PaymentMethod).join(', ')}`,
  })
  method: PaymentMethod;
}

// POST /api/wallet/top-up (simulated): money comes in through a gateway
export class TopUpDto extends PaymentMethodDetailsDto {
  @ApiProperty({
    example: 5000,
    minimum: MIN_TOP_UP_PKR,
    maximum: MAX_TOP_UP_PKR,
    description: `PKR, at most ${MAX_TOP_UP_PKR} per top-up`,
  })
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Min(MIN_TOP_UP_PKR, {
    message: `amount must be at least PKR ${MIN_TOP_UP_PKR}`,
  })
  @Max(MAX_TOP_UP_PKR, {
    message: `amount can be at most PKR ${MAX_TOP_UP_PKR.toLocaleString('en-US')} per top-up`,
  })
  amount: number;

  @ApiProperty({ enum: GATEWAY_METHODS, example: PaymentMethod.JAZZCASH })
  @Transform(toUpperCase)
  @IsIn(GATEWAY_METHODS, {
    message: `method must be one of: ${GATEWAY_METHODS.join(', ')}`,
  })
  method: GatewayMethod;
}
