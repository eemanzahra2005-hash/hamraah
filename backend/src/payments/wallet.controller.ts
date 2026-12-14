// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Body, Controller, Get, HttpStatus, Post, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { PaymentMethod, Role } from '../common/enums';
import { TopUpDto } from './dto/payment-method.dto';
import { WalletService } from './wallet.service';

// Day 5: the customer's wallet. @Roles on the class: CUSTOMER only.
@ApiTags('Wallet')
@ApiBearerAuth()
@Roles(Role.CUSTOMER)
@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('me')
  @ApiOperation({
    summary: 'CUSTOMER: my balance and transactions (newest first, paginated)',
  })
  getMine(
    @CurrentUser('id') userId: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.walletService.getMine(userId, query);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('top-up')
  @ApiOperation({
    summary:
      'CUSTOMER: add money (simulated card / JazzCash / Easypaisa), PKR 100 to 20,000',
  })
  @ApiBody({
    type: TopUpDto,
    examples: {
      jazzcash: {
        summary: 'JazzCash',
        value: {
          amount: 5000,
          method: PaymentMethod.JAZZCASH,
          mobileNumber: '03001234567',
        },
      },
      card: {
        summary: 'Card',
        value: {
          amount: 2000,
          method: PaymentMethod.CARD,
          cardNumber: '4242 4242 4242 4242',
        },
      },
      declined: {
        summary: 'Declined test card (402)',
        value: {
          amount: 2000,
          method: PaymentMethod.CARD,
          cardNumber: '4000 0000 0000 0002',
        },
      },
      tooMuch: {
        summary: 'Over the limit (400)',
        value: {
          amount: 25000,
          method: PaymentMethod.EASYPAISA,
          mobileNumber: '03451234567',
        },
      },
    },
  })
  @ApiResponse({
    status: HttpStatus.PAYMENT_REQUIRED,
    description: 'The gateway declined it; nothing was added',
  })
  topUp(@CurrentUser() user: AuthUser, @Body() dto: TopUpDto) {
    return this.walletService.topUp(user, dto);
  }
}
