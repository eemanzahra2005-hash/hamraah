// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuthUser } from '../auth/interfaces/auth-user.interface';
import {
  Paginated,
  PaginationQueryDto,
} from '../common/dto/pagination-query.dto';
import { NotificationType, RequestStatus } from '../common/enums';
import { countBy } from '../common/list-tools';
import { NotificationsService } from '../notifications/notifications.service';
import { PaymentsService } from '../payments/payments.service';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { CreateReviewDto } from './dto/create-review.dto';
import { QueryAdminReviewsDto } from './dto/query-admin-reviews.dto';
import { Review } from './entities/review.entity';
import {
  addRating,
  FLAG_BELOW_AVERAGE,
  FLAG_MIN_REVIEWS,
  firstName,
  shouldFlag,
} from './rating-math';

// What the PUBLIC sees: the customer's first name only, no phone, no ids
export function toPublicReviewView(review: Review) {
  return {
    id: review.id,
    rating: review.rating,
    comment: review.comment,
    customerName: firstName(review.customer?.name),
    service: review.request?.serviceType?.code ?? null,
    createdAt: review.createdAt,
  };
}

const stars = (rating: number) => `${rating}/5`;

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review) private readonly reviewsRepo: Repository<Review>,
    @InjectRepository(ProviderProfile)
    private readonly providersRepo: Repository<ProviderProfile>,
    private readonly dataSource: DataSource,
    private readonly paymentsService: PaymentsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // ---------- POST /api/requests/:id/review (CUSTOMER) ----------

  async create(user: AuthUser, requestId: string, dto: CreateReviewDto) {
    const result = await this.dataSource.transaction(async (manager) => {
      // 1. Lock the request: two "submit" clicks at once wait in line, and
      //    the second one sees the first review (409) instead of adding two.
      const request = await manager.findOne(ServiceRequest, {
        where: { id: requestId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!request) throw new NotFoundException('Request not found');
      if (request.customerId !== user.id) {
        throw new ForbiddenException('You can only review your own requests');
      }
      if (request.status !== RequestStatus.COMPLETED || !request.providerId) {
        throw new ConflictException(
          `You can review a request only after it is COMPLETED (it is ${request.status})`,
        );
      }
      if (!(await this.paymentsService.isFullyPaid(manager, request))) {
        throw new ConflictException(
          'Pay for this request first (POST /api/payments/requests/:id/pay). Reviews are for paid jobs only.',
        );
      }
      if (await manager.existsBy(Review, { requestId })) {
        throw new ConflictException('You have already reviewed this request');
      }

      // 2. Lock the provider row too: two customers reviewing the same
      //    provider at the same moment must not both read the old average
      //    (a "lost update" would drop one of the ratings).
      const provider = await manager.findOne(ProviderProfile, {
        where: { id: request.providerId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!provider) throw new NotFoundException('Provider not found');
      const { user: providerUser } = await manager.findOneOrFail(
        ProviderProfile,
        {
          where: { id: provider.id },
          relations: { user: true },
          select: { id: true, user: { id: true, name: true } },
        },
      );

      const rating = addRating(provider, dto.rating);
      const flagged = shouldFlag(rating);
      const newlyFlagged = flagged && !provider.isFlagged;
      await manager.update(ProviderProfile, provider.id, {
        ...rating,
        isFlagged: flagged,
        // Keep the first time it was flagged; clear it once the average recovers
        flaggedAt: flagged ? (provider.flaggedAt ?? new Date()) : null,
      });

      const review = await manager.save(
        manager.create(Review, {
          requestId,
          providerId: provider.id,
          customerId: user.id,
          rating: dto.rating,
          comment: dto.comment ? dto.comment : null,
        }),
      );
      return {
        review,
        rating,
        newlyFlagged,
        providerUserId: providerUser.id,
        providerName: providerUser.name,
      };
    });

    // 3. After COMMIT: tell the provider, and the admins if the provider has
    //    just crossed the "below 3.0 after 5 reviews" line.
    const { review, rating, newlyFlagged } = result;
    await this.notificationsService.notify([result.providerUserId], {
      type: NotificationType.REVIEW,
      title: `New review: ${stars(review.rating)}`,
      body:
        (review.comment ?? 'No comment.') +
        ` Your average is now ${rating.ratingAvg} from ${rating.ratingCount} reviews.`,
      data: { requestId, reviewId: review.id, rating: review.rating },
    });
    if (newlyFlagged) {
      await this.notificationsService.notifyAdmins({
        type: NotificationType.PROVIDER_FLAGGED,
        title: `Provider flagged: ${result.providerName}`,
        body: `Average rating ${rating.ratingAvg} after ${rating.ratingCount} reviews (below ${FLAG_BELOW_AVERAGE.toFixed(1)} with at least ${FLAG_MIN_REVIEWS}). See GET /api/admin/providers?flagged=true.`,
        data: { providerId: review.providerId, ...rating },
      });
    }

    return {
      review: {
        id: review.id,
        requestId,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt,
      },
      provider: { id: review.providerId, ...rating },
    };
  }

  // ---------- GET /api/providers/:id/reviews (public) ----------

  async findForProvider(
    providerId: string,
    { page, limit }: PaginationQueryDto,
  ): Promise<
    Paginated<ReturnType<typeof toPublicReviewView>> & {
      provider: {
        id: string;
        name: string;
        ratingAvg: number;
        ratingCount: number;
      };
    }
  > {
    const provider = await this.providersRepo.findOne({
      where: { id: providerId },
      relations: { user: true },
      select: {
        id: true,
        ratingAvg: true,
        ratingCount: true,
        user: { id: true, name: true },
      },
    });
    if (!provider) throw new NotFoundException('Provider not found');

    // Only the columns the public view needs (no phone, email or ids)
    const [rows, total] = await this.reviewsRepo
      .createQueryBuilder('review')
      .leftJoin('review.customer', 'customer')
      .addSelect('customer.name')
      .leftJoin('review.request', 'request')
      .addSelect('request.id')
      .leftJoin('request.serviceType', 'serviceType')
      .addSelect('serviceType.code')
      .where('review.providerId = :providerId', { providerId })
      .orderBy('review.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      provider: {
        id: provider.id,
        name: provider.user.name,
        ratingAvg: provider.ratingAvg,
        ratingCount: provider.ratingCount,
      },
      data: rows.map(toPublicReviewView),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  // ---------- Day 11: GET /api/admin/reviews ----------

  // Every review with the provider (and their flag), the customer and the
  // service. Only the columns the admin page shows (addSelect), so no
  // password hash or phone number is loaded.
  async findAllForAdmin({
    page,
    limit,
    rating,
    flagged,
  }: QueryAdminReviewsDto) {
    const qb = this.reviewsRepo
      .createQueryBuilder('review')
      .leftJoin('review.customer', 'customer')
      .addSelect(['customer.id', 'customer.name'])
      .leftJoin('review.provider', 'provider')
      .addSelect([
        'provider.id',
        'provider.ratingAvg',
        'provider.ratingCount',
        'provider.isFlagged',
      ])
      .leftJoin('provider.user', 'providerUser')
      .addSelect(['providerUser.id', 'providerUser.name'])
      .leftJoin('review.request', 'request')
      .addSelect(['request.id', 'request.completedAt'])
      .leftJoin('request.serviceType', 'serviceType')
      .addSelect(['serviceType.code', 'serviceType.name'])
      .orderBy('review.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);
    if (flagged !== undefined) {
      qb.andWhere('provider.isFlagged = :flagged', { flagged });
    }
    // UI round "professional tables": reviews per star (1-5) for the star
    // chips, with the "flagged only" switch applied but not the stars
    const counts = await countBy(qb, 'review.rating', [1, 2, 3, 4, 5]);
    if (rating) qb.andWhere('review.rating = :rating', { rating });
    const [rows, total] = await qb.getManyAndCount();
    return {
      data: rows.map((review) => ({
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt,
        customer: { id: review.customer.id, name: review.customer.name },
        provider: {
          id: review.provider.id,
          name: review.provider.user.name,
          ratingAvg: review.provider.ratingAvg,
          ratingCount: review.provider.ratingCount,
          isFlagged: review.provider.isFlagged,
        },
        request: {
          id: review.request.id,
          service: review.request.serviceType
            ? {
                code: review.request.serviceType.code,
                name: review.request.serviceType.name,
              }
            : null,
        },
      })),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
      counts,
    };
  }
}
