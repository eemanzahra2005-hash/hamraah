// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
  ParseEnumPipe,
  ParseFloatPipe,
  Post,
  Query,
  UploadedFile,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { RequireApproved } from '../auth/decorators/require-approved.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { ProviderDocumentType, Role, ServiceCode } from '../common/enums';
import { LocationDto } from '../geo/location.dto';
import { ParseCoordinatePipe } from '../geo/parse-coordinate.pipe';
import { documentFilePipe, DocumentUpload } from '../uploads/document-upload';
import { NearbyProviderDto } from './dto/nearby-provider.dto';
import { UpdateAvailabilityDto } from './dto/update-availability.dto';
import { UpdateProviderDto } from './dto/update-provider.dto';
import {
  DEFAULT_RADIUS_KM,
  MAX_RADIUS_KM,
  ProvidersService,
} from './providers.service';

const SERVICE_CODES = Object.values(ServiceCode).join(', ');

// Registration is POST /api/auth/register/provider (AuthController).
// @Roles is on each method because /nearby is @Public().
@ApiTags('Providers')
@ApiBearerAuth()
@Controller('providers')
export class ProvidersController {
  constructor(private readonly providersService: ProvidersService) {}

  // Each query value goes through a pipe before the method runs:
  // - lat / lng: our custom ParseCoordinatePipe (number + inside the twin cities)
  // - service:   built-in ParseEnumPipe (optional: no service = all services)
  // - radiusKm:  built-in ParseFloatPipe (optional: default 10 km)
  @Public()
  @Get('nearby')
  @ApiOperation({
    summary: 'Public: online, approved providers near a point, nearest first',
  })
  @ApiQuery({ name: 'lat', example: 33.7108, description: 'Customer latitude' })
  @ApiQuery({
    name: 'lng',
    example: 73.0612,
    description: 'Customer longitude',
  })
  @ApiQuery({ name: 'service', enum: ServiceCode, required: false })
  @ApiQuery({
    name: 'radiusKm',
    required: false,
    example: DEFAULT_RADIUS_KM,
    description: `Search radius in km (default ${DEFAULT_RADIUS_KM}, at most ${MAX_RADIUS_KM})`,
  })
  @ApiOkResponse({ type: NearbyProviderDto, isArray: true })
  @ApiBadRequestResponse({
    description:
      'Missing / invalid lat or lng, outside Islamabad/Rawalpindi, bad service or radius',
  })
  findNearby(
    @Query('lat', new ParseCoordinatePipe('lat')) lat: number,
    @Query('lng', new ParseCoordinatePipe('lng')) lng: number,
    @Query(
      'service',
      new ParseEnumPipe(ServiceCode, {
        optional: true,
        exceptionFactory: () =>
          new BadRequestException(`service must be one of: ${SERVICE_CODES}`),
      }),
    )
    service?: ServiceCode,
    @Query(
      'radiusKm',
      new ParseFloatPipe({
        optional: true,
        exceptionFactory: () =>
          new BadRequestException('radiusKm must be a number, e.g. 5'),
      }),
    )
    radiusKm?: number,
  ) {
    return this.providersService.findNearby({ lat, lng }, service, radiusKm);
  }

  // ---------- The logged-in PROVIDER ----------
  // Profile routes work while PENDING / REJECTED; work routes need approval.

  @Roles(Role.PROVIDER)
  @Get('me')
  @ApiOperation({
    summary: 'PROVIDER: my profile, services and approval status',
  })
  getMine(@CurrentUser('id') userId: string) {
    return this.providersService.getMine(userId);
  }

  @Roles(Role.PROVIDER)
  @Patch('me')
  @ApiOperation({ summary: 'PROVIDER: change my services or vehicle type' })
  updateMine(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateProviderDto,
  ) {
    return this.providersService.updateMine(userId, dto);
  }

  @Roles(Role.PROVIDER)
  @RequireApproved()
  @Patch('me/availability')
  @ApiOperation({ summary: 'PROVIDER (approved): go online or offline' })
  setAvailability(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateAvailabilityDto,
  ) {
    return this.providersService.setAvailability(userId, dto.isOnline);
  }

  @Roles(Role.PROVIDER)
  @RequireApproved()
  @Patch('me/location')
  @ApiOperation({
    summary:
      'PROVIDER (approved): share my current location (only while online)',
    description:
      'Day 5: during a job the new position is also broadcast over Socket.io to the room request:<id> as "provider:location". The response says which request was updated (activeRequestId, or null).',
  })
  @ApiBadRequestResponse({
    description: 'Offline, or outside Islamabad/Rawalpindi',
  })
  updateLocation(@CurrentUser('id') userId: string, @Body() dto: LocationDto) {
    return this.providersService.updateLocation(userId, dto);
  }

  // NOT @RequireApproved(): the admin needs this document to approve them
  // Day 10: ?type= picks one of the four onboarding slots (ParseEnumPipe,
  // optional, so the Day 3 call without a type still works)
  @Roles(Role.PROVIDER)
  @Post('me/documents')
  @DocumentUpload()
  @ApiOperation({
    summary:
      'PROVIDER: upload my CNIC / licence / photo (a REJECTED provider applies again)',
    description:
      'Day 10: ?type=CNIC_FRONT | CNIC_BACK | LICENCE | PHOTO saves it in that slot of "documents" (PHOTO must be an image). Without a type: the single Day 3 documentUrl.',
  })
  @ApiQuery({ name: 'type', enum: ProviderDocumentType, required: false })
  uploadDocument(
    @CurrentUser('id') userId: string,
    @UploadedFile(documentFilePipe) file: Express.Multer.File,
    @Query(
      'type',
      new ParseEnumPipe(ProviderDocumentType, {
        optional: true,
        exceptionFactory: () =>
          new BadRequestException(
            `type must be one of: ${Object.values(ProviderDocumentType).join(', ')}`,
          ),
      }),
    )
    type?: ProviderDocumentType,
  ) {
    return this.providersService.uploadDocument(userId, file, type);
  }
}
