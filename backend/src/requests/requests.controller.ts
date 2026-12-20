// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireApproved } from '../auth/decorators/require-approved.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Role } from '../common/enums';
import { CreateRequestDto } from './dto/create-request.dto';
import { QueryJobsDto } from './dto/query-requests.dto';
import { QuoteRequestDto } from './dto/quote-request.dto';
import {
  CancelRequestDto,
  RejectOfferDto,
  UpdateRequestStatusDto,
  VerifyOtpDto,
} from './dto/request-actions.dto';
import {
  BatteryDetailsDto,
  FuelDetailsDto,
  MechanicDetailsDto,
  TowingDetailsDto,
  TyreDetailsDto,
} from './dto/request-details.dto';
import { CREATE_EXAMPLES, QUOTE_EXAMPLES } from './dto/request-examples';
import { QuoteResponseDto } from './dto/request-responses.dto';
import { ProviderJobsService } from './provider-jobs.service';
import { RequestsService } from './requests.service';

// Day 4: the service-request flow.
// @Roles is on each method: customers and providers share this controller.
// Static paths (quote, my, offers/mine) come BEFORE ":id", because Express
// matches routes in the order they are registered.
@ApiTags('Requests')
@ApiBearerAuth()
// The 5 "details" classes are not used directly by a route, so Swagger is
// told about them here (they appear in the oneOf of QuoteRequestDto)
@ApiExtraModels(
  FuelDetailsDto,
  TyreDetailsDto,
  MechanicDetailsDto,
  BatteryDetailsDto,
  TowingDetailsDto,
)
@Controller('requests')
export class RequestsController {
  constructor(
    private readonly requestsService: RequestsService,
    private readonly providerJobs: ProviderJobsService,
  ) {}

  // ---------- CUSTOMER: quote and book ----------

  @Roles(Role.CUSTOMER)
  // Each quote asks the routing server, so 20 per minute is plenty
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('quote')
  @HttpCode(HttpStatus.OK) // nothing is created
  @ApiOperation({
    summary:
      'CUSTOMER: price + the best 5 providers within 15 km (road distance, ETA), nothing saved',
  })
  @ApiBody({ type: QuoteRequestDto, examples: QUOTE_EXAMPLES })
  @ApiOkResponse({ type: QuoteResponseDto })
  @ApiBadRequestResponse({
    description:
      'Wrong details for the service, fuel type of another vehicle, outside the service area',
  })
  @ApiForbiddenResponse({ description: 'Not a CUSTOMER, or not my vehicle' })
  quote(@CurrentUser('id') userId: string, @Body() dto: QuoteRequestDto) {
    return this.requestsService.quote(userId, dto);
  }

  @Roles(Role.CUSTOMER)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  @ApiOperation({
    summary:
      'CUSTOMER: book. REQUESTED -> SEARCHING, then offered to the best provider (45 s each)',
  })
  @ApiBody({ type: CreateRequestDto, examples: CREATE_EXAMPLES })
  @ApiCreatedResponse({
    description:
      'The request, with my OTP, the share link and the search status',
  })
  @ApiConflictResponse({ description: 'I already have an active request' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateRequestDto) {
    return this.requestsService.create(user, dto);
  }

  @Roles(Role.CUSTOMER)
  @Get('my')
  // UI round: + ?service=&from=&to= (date presets), ?sort=&order=, and
  // `counts` per status in the answer (the filter chips)
  @ApiOperation({
    summary:
      'CUSTOMER: my requests, newest first (paginated, sortable, counts per status)',
  })
  findMine(@CurrentUser('id') userId: string, @Query() query: QueryJobsDto) {
    return this.requestsService.findMine(userId, query);
  }

  // ---------- PROVIDER: offers ----------

  @Roles(Role.PROVIDER)
  @RequireApproved()
  @Get('offers/mine')
  @ApiOperation({
    summary:
      'PROVIDER (approved, online): requests offered to me right now (45 s to answer)',
  })
  findMyOffers(@CurrentUser('id') userId: string) {
    return this.providerJobs.findMyOffers(userId);
  }

  // ---------- Any role: access is checked per request ----------

  @Get(':id')
  @ApiOperation({
    summary:
      'One request: its customer (sees the OTP), its provider, that provider’s partner, or an admin',
  })
  @ApiForbiddenResponse({ description: 'Not my request' })
  @ApiNotFoundResponse({ description: 'Request not found' })
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.requestsService.findOneFor(user, id);
  }

  @Get(':id/history')
  @ApiOperation({
    summary: 'Timeline: every status change, who did it and when',
  })
  @ApiForbiddenResponse({ description: 'Not my request' })
  history(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.requestsService.historyFor(user, id);
  }

  // ---------- CUSTOMER: cancel / retry ----------

  @Roles(Role.CUSTOMER)
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'CUSTOMER: cancel until the work starts (reason required; fee if a provider already accepted)',
  })
  @ApiConflictResponse({
    description: 'IN_PROGRESS, COMPLETED or already CANCELLED',
  })
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelRequestDto,
  ) {
    return this.requestsService.cancel(user, id, dto.reason);
  }

  @Roles(Role.CUSTOMER)
  @Post(':id/retry')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'CUSTOMER: search again after "no provider available" (3 more offers)',
  })
  @ApiConflictResponse({
    description: 'Not SEARCHING, or still waiting for an answer',
  })
  retry(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.requestsService.retry(user, id);
  }

  // ---------- PROVIDER: the job ----------

  @Roles(Role.PROVIDER)
  @RequireApproved()
  @Post(':id/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'PROVIDER: accept an offer (race-safe: locked row in a transaction)',
  })
  @ApiConflictResponse({
    description:
      'Already accepted / cancelled, not offered to me, offer expired, or I am busy',
  })
  accept(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.providerJobs.accept(user, id);
  }

  @Roles(Role.PROVIDER)
  @RequireApproved()
  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'PROVIDER: reject an offer (it goes to the next provider)',
  })
  @ApiConflictResponse({
    description: 'Not offered to me, or already answered',
  })
  reject(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectOfferDto,
  ) {
    return this.providerJobs.reject(user, id, dto.reason);
  }

  @Roles(Role.PROVIDER)
  @RequireApproved()
  @Patch(':id/status')
  @ApiOperation({
    summary:
      'PROVIDER: next step only: ON_THE_WAY -> ARRIVED -> IN_PROGRESS (after OTP) -> COMPLETED',
  })
  @ApiConflictResponse({
    description: 'Not the next step, or the OTP is not verified yet',
  })
  @ApiForbiddenResponse({ description: 'Not my job' })
  updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRequestStatusDto,
  ) {
    return this.providerJobs.updateStatus(user, id, dto);
  }

  @Roles(Role.PROVIDER)
  @RequireApproved()
  @Post(':id/verify-otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'PROVIDER: check the code the customer reads out (at ARRIVED, before IN_PROGRESS)',
  })
  @ApiBadRequestResponse({
    description: 'Wrong OTP (tries left in the message)',
  })
  @ApiResponse({
    status: HttpStatus.LOCKED,
    description: '5 wrong tries: the OTP is locked',
  })
  verifyOtp(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerifyOtpDto,
  ) {
    return this.providerJobs.verifyOtp(user, id, dto.otp);
  }
}
