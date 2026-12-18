// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../common/enums';
import { QueryAdminReviewsDto } from './dto/query-admin-reviews.dto';
import { ReviewsService } from './reviews.service';

// Day 11: the admin's reviews page. The public route (GET
// /api/providers/:id/reviews) shows ONE provider and the customer's first
// name only; the admin sees every review with full names, newest first.
@ApiTags('Admin')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Not an ADMIN' })
@Roles(Role.ADMIN)
@Controller('admin/reviews')
export class AdminReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get()
  @ApiOperation({
    summary: 'ADMIN: every review, filter by stars and flagged providers',
  })
  findAll(@Query() query: QueryAdminReviewsDto) {
    return this.reviewsService.findAllForAdmin(query);
  }
}
