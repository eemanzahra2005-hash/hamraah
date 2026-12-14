// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiGoneResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/decorators/public.decorator';
import { TrackResponseDto } from './dto/request-responses.dto';
import { TrackingService } from './tracking.service';

// Day 4: GET /api/track/:shareToken, the link a customer sends to family.
// @Public(): family members have no Hamraah account.
@ApiTags('Tracking')
@Public()
@Controller('track')
export class TrackingController {
  constructor(private readonly trackingService: TrackingService) {}

  // Each call may ask the routing server for a live ETA, so 30 per minute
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
}
