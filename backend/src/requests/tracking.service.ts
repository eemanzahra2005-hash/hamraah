// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { GoneException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TrackResponseDto, TrackRouteDto } from './dto/request-responses.dto';
import { ServiceRequest } from './entities/service-request.entity';
import { LiveTrackingService } from './live-tracking.service';
import { JOB_STATUSES } from './request-state-machine';
import { providerPositionOf } from './request-view';
import {
  firstName,
  SHARE_LINK_HOURS,
  shareLinkExpiresAt,
} from './request-utils';

// Day 4: the public "track my help" page. The customer shares the link
// /track/<shareToken> with family. No login: the long random token IS
// the permission. Only limited data is returned (no customer name, phone,
// address or OTP), and the link dies 2 hours after the job ends.
// Day 9: the position, heading, distance and ETA come from
// LiveTrackingService (the saved route), so a family member polling this
// page no longer makes the server ask OSRM every time.
@Injectable()
export class TrackingService {
  constructor(
    @InjectRepository(ServiceRequest)
    private readonly requestsRepo: Repository<ServiceRequest>,
    private readonly liveTracking: LiveTrackingService,
  ) {}

  // GET /api/track/:shareToken
  async track(shareToken: string): Promise<TrackResponseDto> {
    const { request, linkExpiresAt } = await this.findShared(shareToken);

    // The provider's position only while the job is running
    const { provider } = request;
    const running = Boolean(provider) && JOB_STATUSES.includes(request.status);
    const position = running ? providerPositionOf(request) : null;
    const remaining = position
      ? this.liveTracking.remaining(request, position)
      : null;

    return {
      status: request.status,
      service: request.serviceType.name,
      provider: provider
        ? {
            firstName: firstName(provider.user.name),
            vehicleType: provider.vehicleType,
            location: position
              ? {
                  lat: position.lat,
                  lng: position.lng,
                  heading: position.heading,
                  at: position.at,
                }
              : null,
          }
        : null,
      etaMinutes: remaining?.etaMinutes ?? null,
      distanceKm: remaining?.distanceKm ?? null,
      nearby: remaining?.nearby ?? false,
      updatedAt: request.updatedAt,
      completedAt: request.completedAt,
      cancelledAt: request.cancelledAt,
      linkExpiresAt,
    };
  }

  // Day 9: GET /api/track/:shareToken/route, the line on the family's map.
  // The same route as the customer sees, without the request id.
  async route(shareToken: string): Promise<TrackRouteDto> {
    const { request } = await this.findShared(shareToken);
    const { requestId: _requestId, ...route } =
      await this.liveTracking.routeFor(request);
    return route;
  }

  // The request behind a share link: 404 unknown, 410 expired
  private async findShared(shareToken: string) {
    // shareToken is select: false, but it can still be used in WHERE
    const request = await this.requestsRepo.findOne({
      where: { shareToken },
      relations: { serviceType: true, provider: { user: true } },
    });
    if (!request) {
      throw new NotFoundException('Tracking link not found');
    }
    const linkExpiresAt = shareLinkExpiresAt(request);
    if (linkExpiresAt && linkExpiresAt.getTime() <= Date.now()) {
      // 410 Gone: the link existed, but it will never work again
      throw new GoneException(
        `This tracking link has expired (${SHARE_LINK_HOURS} hours after the job ended)`,
      );
    }
    return { request, linkExpiresAt };
  }
}
