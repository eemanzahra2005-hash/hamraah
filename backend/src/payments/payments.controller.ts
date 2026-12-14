// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireApproved } from '../auth/decorators/require-approved.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { PaymentMethod, Role } from '../common/enums';
import { PayDto } from './dto/payment-method.dto';
import { PaymentsService } from './payments.service';

// Ready-made bodies for the Swagger "Examples" drop-down
const PAY_EXAMPLES = {
  wallet: { summary: 'Wallet', value: { method: PaymentMethod.WALLET } },
  card: {
    summary: 'Card (succeeds)',
    value: { method: PaymentMethod.CARD, cardNumber: '4242 4242 4242 4242' },
  },
  declinedCard: {
    summary: 'Test card that is DECLINED (402)',
    value: { method: PaymentMethod.CARD, cardNumber: '4000 0000 0000 0002' },
  },
  jazzcash: {
    summary: 'JazzCash',
    value: { method: PaymentMethod.JAZZCASH, mobileNumber: '03001234567' },
  },
  easypaisa: {
    summary: 'Easypaisa',
    value: { method: PaymentMethod.EASYPAISA, mobileNumber: '03451234567' },
  },
  cash: {
    summary: 'Cash (the provider confirms it)',
    value: { method: PaymentMethod.CASH },
  },
};

// Day 5: paying for a request
@ApiTags('Payments')
@ApiBearerAuth()
@Controller('payments/requests')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Roles(Role.CUSTOMER)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post(':id/pay')
  @ApiOperation({
    summary:
      'CUSTOMER: pay what is due now. FUEL: the fuel after a rider accepts (FUEL_PREPAY), the service after COMPLETED. Others: after COMPLETED.',
  })
  @ApiBody({ type: PayDto, examples: PAY_EXAMPLES })
  @ApiCreatedResponse({
    description: 'The payment (PAID, or PENDING for cash) and the summary',
  })
  @ApiResponse({
    status: HttpStatus.PAYMENT_REQUIRED,
    description: 'Card declined (saved as FAILED), or wallet balance too low',
  })
  @ApiConflictResponse({
    description:
      'Nothing due yet, already paid, cancelled, or a payment still processing',
  })
  @ApiForbiddenResponse({ description: 'Not my request' })
  pay(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PayDto,
  ) {
    return this.paymentsService.pay(user, id, dto);
  }

  @Roles(Role.PROVIDER)
  @RequireApproved()
  @Post(':id/cash-received')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'PROVIDER (assigned): I received the cash; every PENDING cash payment becomes PAID',
  })
  @ApiConflictResponse({ description: 'No cash payment is waiting' })
  confirmCash(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.paymentsService.confirmCash(user, id);
  }

  @Get(':id')
  @ApiOperation({
    summary:
      "A request's payments and what is still due (customer, its provider, that provider's partner, admin)",
  })
  @ApiForbiddenResponse({ description: 'Not my request' })
  findForRequest(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.paymentsService.findForRequest(user, id);
  }
}
