// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiGoneResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/decorators/public.decorator';
import { TrackResponseDto, TrackRouteDto } from './dto/request-responses.dto';
import { TrackingService } from './tracking.service';

// Day 4: GET /api/track/:shareToken, the link a customer sends to family.
// @Public(): family members have no Hamraah account.
@ApiTags('Tracking')
@Public()
@Controller('track')
export class TrackingController {
  constructor(private readonly trackingService: TrackingService) {}

  // A public page polls this: 30 per minute per visitor is plenty
  // (Day 9: the ETA now comes from the saved route, not a new OSRM call)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':shareToken')
  @ApiOperation({
    summary:
      'Public: status, provider first name, vehicle type, live location and ETA (no login)',
  })
  @ApiOkResponse({ type: TrackResponseDto })
  @ApiNotFoundResponse({ description: 'Unknown link' })
  @ApiGoneResponse({
    description: 'Expired: 2 hours after completion or cancellation',
  })
  track(@Param('shareToken') shareToken: string) {
    return this.trackingService.track(shareToken);
  }

  // Day 9: the road line for the family's map. Live positions come over
  // the guest socket (io(url, { auth: { shareToken } }), room track:<id>).
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':shareToken/route')
  @ApiOperation({
    summary:
      'Public: route provider -> customer for the share-trip map (road line, distance and ETA left)',
  })
  @ApiOkResponse({ type: TrackRouteDto })
  @ApiNotFoundResponse({ description: 'Unknown link' })
  @ApiGoneResponse({ description: 'Expired' })
  @ApiConflictResponse({ description: 'No provider yet, or the trip ended' })
  route(@Param('shareToken') shareToken: string) {
    return this.trackingService.route(shareToken);
  }
}
