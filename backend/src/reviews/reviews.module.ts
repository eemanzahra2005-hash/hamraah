// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationsModule } from '../notifications/notifications.module';
import { PaymentsModule } from '../payments/payments.module';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { Review } from './entities/review.entity';
import { ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Review, ProviderProfile]),
    PaymentsModule, // PaymentsService.isFullyPaid: reviews are for paid jobs
    NotificationsModule, // tell the provider, and the admins when flagged
  ],
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
