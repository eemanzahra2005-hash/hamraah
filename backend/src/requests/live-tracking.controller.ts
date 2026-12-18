// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequireApproved } from '../auth/decorators/require-approved.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Role } from '../common/enums';
import { DemoSimulationService } from './demo-simulation.service';
import {
  StartSimulationDto,
  TrackingEventDto,
  TrackingRouteDto,
  TrackLocationDto,
} from './dto/tracking.dto';
import { LiveTrackingService } from './live-tracking.service';

// Day 9: live tracking of one request.
// The controller only reads the HTTP parts (user, id, body) and calls a
// service: the rules live in LiveTrackingService and DemoSimulationService.
// ParseUUIDPipe turns a malformed id into 400 before any database query.
@ApiTags('Live tracking')
@ApiBearerAuth()
@Controller('requests')
export class LiveTrackingController {
  constructor(
    private readonly liveTracking: LiveTrackingService,
    private readonly simulation: DemoSimulationService,
  ) {}

  // A phone sends its GPS every few seconds: one a second is plenty
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Roles(Role.PROVIDER)
  @RequireApproved()
  @Patch(':id/location')
  @ApiOperation({
    summary:
      'PROVIDER (assigned): send my position during the job; saved on the request and broadcast as "provider:location"',
    description:
      'ACCEPTED to IN_PROGRESS only. The answer (and the socket event) carries the road distance and ETA left, "nearby" under 300 m, and the heading (sent, or worked out from the last position).',
  })
  @ApiOkResponse({ type: TrackingEventDto })
  @ApiBadRequestResponse({
    description: 'lat / lng not numbers or outside Islamabad/Rawalpindi',
  })
  @ApiForbiddenResponse({
    description: 'Not a provider, or not the provider assigned to this job',
  })
  @ApiConflictResponse({ description: 'The job is not running' })
  updateLocation(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TrackLocationDto,
  ) {
    return this.liveTracking.updateFromProvider(user, id, dto);
  }

  // May call OSRM (first route, or after leaving the route)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':id/route')
  @ApiOperation({
    summary:
      'Route provider -> customer for the live map: road line, distance and ETA left (ROUTING_SERVICE)',
    description:
      'Same access as GET /requests/:id. OSRM is asked once and the route is kept; it is planned again when the provider is more than 150 m off it. Without OSRM: a straight line and the Haversine estimate.',
  })
  @ApiOkResponse({ type: TrackingRouteDto })
  @ApiForbiddenResponse({ description: 'Not my request' })
  @ApiConflictResponse({
    description: 'No provider yet, the trip has ended, or no location yet',
  })
  route(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.liveTracking.routeForViewer(user, id);
  }

  // ---------- Demo simulation ----------

  @Get(':id/demo/simulate')
  @ApiOperation({
    summary:
      'Demo simulation: may I start it (allowed), and is it running (step / steps)?',
  })
  simulationInfo(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.simulation.info(user, id);
  }

  @Roles(Role.ADMIN, Role.CUSTOMER, Role.PROVIDER)
  @Post(':id/demo/simulate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'ADMIN (or, with DEMO_MODE=true, the customer / provider): drive the provider along the route, one point every 2 s',
    description:
      'Sends the same "provider:location" events as a real phone. autoStatus (default true): ACCEPTED -> ON_THE_WAY at the start and ARRIVED at the end (a FUEL job needs the fuel paid first).',
  })
  @ApiForbiddenResponse({
    description: 'Not an admin, and DEMO_MODE is not true',
  })
  @ApiConflictResponse({
    description:
      'Already running, no provider yet, already arrived, or the fuel is not paid',
  })
  startSimulation(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: StartSimulationDto,
  ) {
    return this.simulation.start(user, id, dto);
  }

  @Roles(Role.ADMIN, Role.CUSTOMER, Role.PROVIDER)
  @Delete(':id/demo/simulate')
  @ApiOperation({ summary: 'Stop the demo simulation of this request' })
  stopSimulation(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.simulation.stop(user, id);
  }
}
