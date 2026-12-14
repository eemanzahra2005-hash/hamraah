// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Review } from './entities/review.entity';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review) private readonly reviewsRepo: Repository<Review>,
  ) {}

  // Latest reviews received by one provider (shown on the provider's profile)
  findForProvider(providerId: string) {
    return this.reviewsRepo.find({
      where: { request: { provider: { id: providerId } } },
      order: { createdAt: 'DESC' },
      take: 20,
    });
  }
}
