// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  StreamableFile,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Role } from '../common/enums';
import { InvoicesService } from './invoices.service';

@ApiTags('Invoices')
@ApiBearerAuth()
@Controller()
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  // StreamableFile sends raw bytes with the right headers. Nest's
  // ClassSerializerInterceptor leaves it alone (it is not a JSON object).
  // Day 11: + PARTNER (the pump / workshop of the rider who did the job)
  @Roles(Role.CUSTOMER, Role.PROVIDER, Role.PARTNER, Role.ADMIN)
  @Get('requests/:id/invoice')
  @ApiOperation({
    summary:
      'CUSTOMER (owner), PROVIDER (assigned), PARTNER (of that provider) or ADMIN: the PDF invoice of a COMPLETED request',
    description:
      'Generated with pdfkit. A copy is also saved in backend/invoices/. In Swagger, click "Download file".',
  })
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    description: 'The PDF file',
    content: {
      'application/pdf': { schema: { type: 'string', format: 'binary' } },
    },
  })
  @ApiForbiddenResponse({
    description: 'Not your request (or not your rider\'s job)',
  })
  @ApiConflictResponse({ description: 'Not COMPLETED yet' })
  async getInvoice(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const { fileName, pdf } = await this.invoicesService.getInvoice(user, id);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `inline; filename="${fileName}"`,
      length: pdf.length,
    });
  }
}
