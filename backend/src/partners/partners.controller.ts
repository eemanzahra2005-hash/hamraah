// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { RequireApproved } from '../auth/decorators/require-approved.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../common/enums';
import { documentFilePipe, DocumentUpload } from '../uploads/document-upload';
import { QueryPartnersDto } from './dto/query-partners.dto';
import { UpdatePartnerDto } from './dto/update-partner.dto';
import { PartnersService } from './partners.service';

// @Roles is put on each method (not on the class), because the map route
// below is @Public() and has no logged-in user for RolesGuard to check.
// Registration is POST /api/auth/register/partner (AuthController).
@ApiTags('Partners')
@ApiBearerAuth()
@Controller('partners')
export class PartnersController {
  constructor(private readonly partnersService: PartnersService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Public: approved petrol pumps and workshops for the map',
  })
  findApproved(@Query() query: QueryPartnersDto) {
    return this.partnersService.findApproved(query.type);
  }

  // ---------- The logged-in PARTNER ----------

  // Day 11: NOT @RequireApproved() any more (like GET /api/providers/me):
  // a PENDING or REJECTED partner needs their business, its status and
  // the admin's reason for the onboarding / status screen. The WORK routes
  // below (providers, requests, earnings) still need an approved business.
  @Roles(Role.PARTNER)
  @Get('me')
  @ApiOperation({
    summary:
      'PARTNER (any status): my business, its services and approval status',
  })
  getMine(@CurrentUser('id') userId: string) {
    return this.partnersService.getMine(userId);
  }

  // Day 11: any status, so the onboarding can fix details before approval
  @Roles(Role.PARTNER)
  @Patch('me')
  @ApiOperation({
    summary:
      'PARTNER (any status): update my business details, location and services',
  })
  updateMine(@CurrentUser('id') userId: string, @Body() dto: UpdatePartnerDto) {
    return this.partnersService.updateMine(userId, dto);
  }

  @Roles(Role.PARTNER)
  @RequireApproved()
  @Get('me/providers')
  @ApiOperation({
    summary: 'PARTNER (approved): riders / mechanics working for me',
  })
  findMyProviders(@CurrentUser('id') userId: string) {
    return this.partnersService.findMyProviders(userId);
  }

  // :id is the provider PROFILE id (from GET /api/partners/me/providers)
  @Roles(Role.PARTNER)
  @RequireApproved()
  @Patch('me/providers/:id/remove')
  @ApiOperation({
    summary: 'PARTNER (approved): a provider stops working for me',
  })
  @ApiNotFoundResponse({ description: 'Not one of my providers' })
  removeMyProvider(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.partnersService.removeMyProvider(userId, id);
  }

  // NOT @RequireApproved(): a PENDING or REJECTED partner must be able to
  // send the document the admin needs in order to approve them.
  @Roles(Role.PARTNER)
  @Post('me/documents')
  @DocumentUpload()
  @ApiOperation({
    summary:
      'PARTNER: upload my business document (a REJECTED partner applies again)',
  })
  uploadDocument(
    @CurrentUser('id') userId: string,
    @UploadedFile(documentFilePipe) file: Express.Multer.File,
  ) {
    return this.partnersService.uploadDocument(userId, file);
  }
}
