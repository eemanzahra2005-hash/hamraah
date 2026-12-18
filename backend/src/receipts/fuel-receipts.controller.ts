// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UploadedFile,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireApproved } from '../auth/decorators/require-approved.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Role } from '../common/enums';
import { ReviewReceiptDto } from './dto/review-receipt.dto';
import { FuelReceiptsService } from './fuel-receipts.service';
import { ReceiptUpload, receiptFilePipe } from './receipt-upload';

@ApiTags('Fuel receipts')
@ApiBearerAuth()
@Controller()
export class FuelReceiptsController {
  constructor(private readonly receiptsService: FuelReceiptsService) {}

  // OCR uses real CPU, so a stricter limit than the global one
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  // Day 9: the CUSTOMER too (the rider often hands them the slip).
  // @RequireApproved only checks providers; customers pass straight through.
  @Roles(Role.PROVIDER, Role.CUSTOMER)
  @RequireApproved()
  @Post('requests/:id/fuel-receipt')
  @HttpCode(HttpStatus.OK)
  @ReceiptUpload()
  @ApiOperation({
    summary:
      'PROVIDER (assigned) or CUSTOMER (own request): upload the pump receipt photo of a COMPLETED fuel job; OCR checks litres and amount (5% tolerance)',
    description:
      'Result: MATCH, MISMATCH (partner + admin notified) or UNREADABLE (admin reviews it; a clearer photo may be uploaded again).',
  })
  @ApiForbiddenResponse({ description: 'Not your job / not your request' })
  @ApiConflictResponse({
    description: 'Not COMPLETED yet, or already checked (MATCH / MISMATCH)',
  })
  upload(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile(receiptFilePipe) file: Express.Multer.File,
  ) {
    return this.receiptsService.upload(user, id, file);
  }

  @Roles(Role.ADMIN)
  @Patch('admin/requests/:id/receipt-check')
  @ApiOperation({
    summary:
      'ADMIN: decide an UNREADABLE fuel receipt by hand (MATCH or MISMATCH, with a note)',
  })
  @ApiConflictResponse({
    description: 'No receipt yet, or it is not UNREADABLE',
  })
  review(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewReceiptDto,
  ) {
    return this.receiptsService.review(admin, id, dto);
  }
}
