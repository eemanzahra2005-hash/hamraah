// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  GoneException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RequestStatus } from '../common/enums';
import { ROUTING_SERVICE } from '../routing/routing.constants';
import type { RoutingService } from '../routing/routing-service.interface';
import { TrackResponseDto } from './dto/request-responses.dto';
import { ServiceRequest } from './entities/service-request.entity';
import { JOB_STATUSES } from './request-state-machine';
import { firstName, SHARE_LINK_HOURS } from './request-utils';

// Day 4: the public "track my help" page. The customer shares the link
// /api/track/<shareToken> with family. No login: the long random token IS
// the permission. Only limited data is returned (no customer name, phone,
// address or OTP), and the link dies 2 hours after the job ends.
@Injectable()
export class TrackingService {
  constructor(
    @InjectRepository(ServiceRequest)
    private readonly requestsRepo: Repository<ServiceRequest>,
    @Inject(ROUTING_SERVICE) private readonly routing: RoutingService,
  ) {}

  async track(shareToken: string): Promise<TrackResponseDto> {
    // shareToken is select: false, but it can still be used in WHERE
    const request = await this.requestsRepo.findOne({
      where: { shareToken },
      relations: { serviceType: true, provider: { user: true } },
    });
    if (!request) {
      throw new NotFoundException('Tracking link not found');
    }

    const closedAt = request.completedAt ?? request.cancelledAt;
    const linkExpiresAt = closedAt
      ? new Date(closedAt.getTime() + SHARE_LINK_HOURS * 60 * 60 * 1000)
      : null;
    if (linkExpiresAt && linkExpiresAt.getTime() <= Date.now()) {
      // 410 Gone: the link existed, but it will never work again
      throw new GoneException(
        `This tracking link has expired (${SHARE_LINK_HOURS} hours after the job ended)`,
      );
    }

    // The provider's position only while the job is running
    const { provider } = request;
    const location =
      provider &&
      JOB_STATUSES.includes(request.status) &&
      provider.currentLat !== null &&
      provider.currentLng !== null
        ? { lat: provider.currentLat, lng: provider.currentLng }
        : null;

    // Live ETA from the provider's current position to the customer
    let etaMinutes: number | null = null;
    if (
      location &&
      (request.status === RequestStatus.ACCEPTED ||
        request.status === RequestStatus.ON_THE_WAY)
    ) {
      const [route] = await this.routing.routesTo([location], {
        lat: request.lat,
        lng: request.lng,
      });
      etaMinutes = route.durationMinutes;
    } else if (
      request.status === RequestStatus.ARRIVED ||
      request.status === RequestStatus.IN_PROGRESS
    ) {
      etaMinutes = 0; // already there
    }

    return {
      status: request.status,
      service: request.serviceType.name,
      provider: provider
        ? {
            firstName: firstName(provider.user.name),
            vehicleType: provider.vehicleType,
            location,
          }
        : null,
      etaMinutes,
      updatedAt: request.updatedAt,
      linkExpiresAt,
    };
  }
}
