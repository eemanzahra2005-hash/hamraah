// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { Role } from '../common/enums';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewsService } from './reviews.service';

// Day 5: @Controller() with no prefix, because the two routes live under
// different paths (requests/... and providers/...). Neither clashes with
// RequestsController or ProvidersController: the paths are longer.
@ApiTags('Reviews')
@Controller()
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Roles(Role.CUSTOMER)
  @ApiBearerAuth()
  @Post('requests/:id/review')
  @ApiOperation({
    summary:
      'CUSTOMER: rate the provider (1-5) once, after the request is COMPLETED and fully paid',
    description:
      'Updates the provider ratingAvg / ratingCount. Below 3.0 after at least 5 reviews flags the provider for the admin.',
  })
  @ApiForbiddenResponse({ description: 'Not your request' })
  @ApiConflictResponse({
    description: 'Not COMPLETED yet, not paid yet, or already reviewed',
  })
  create(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateReviewDto,
  ) {
    return this.reviewsService.create(user, id, dto);
  }

  @Public()
  @Get('providers/:id/reviews')
  @ApiOperation({
    summary:
      'Public: reviews of one provider, newest first (customer first name only)',
  })
  @ApiNotFoundResponse({ description: 'Provider not found' })
  findForProvider(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PaginationQueryDto,
  ) {
    return this.reviewsService.findForProvider(id, query);
  }
}
