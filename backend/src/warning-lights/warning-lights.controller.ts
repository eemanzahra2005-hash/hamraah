// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Controller, Get, Post, Query, UploadedFile } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { Role } from '../common/enums';
import { warningPhotoPipe, WarningPhotoUpload } from './warning-photo-upload';
import { WarningLightsService } from './warning-lights.service';

// Day 12: "Snap your dashboard": which warning lights are on, what they
// mean, is it safe to drive, and which Hamraah service can help.
@ApiTags('Warning lights')
@ApiBearerAuth()
@Roles(Role.CUSTOMER) // every route of this controller is for customers
@Controller('warning-lights')
export class WarningLightsController {
  constructor(private readonly warningLights: WarningLightsService) {}

  @Get('status')
  @ApiOperation({
    summary:
      'CUSTOMER: is the detector ready? READY, MODEL_NOT_TRAINED or UNAVAILABLE (+ the classes the model knows)',
  })
  @ApiOkResponse({ description: '{ status, message, classes, knownLights }' })
  @ApiForbiddenResponse({ description: 'Not a CUSTOMER' })
  status() {
    return this.warningLights.status();
  }

  @Get('guide')
  @ApiOperation({
    summary:
      'CUSTOMER: every warning light Hamraah can explain (meaning, severity, what to do, service), worst first',
  })
  guide() {
    return this.warningLights.guide();
  }

  // Each scan runs a neural network (and maybe Gemini): a stricter limit
  // than the global 100 per minute
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('scan')
  @WarningPhotoUpload()
  @ApiOperation({
    summary:
      'CUSTOMER: upload a dashboard photo (field "image"); finds the warning lights (YOLOv8), explains them and suggests a service',
    description:
      'Saved in the history (without the photo). Lights are sorted worst first; severity = the worst light (STOP_NOW, SERVICE_SOON, INFO) or null when none was found.',
  })
  @ApiCreatedResponse({
    description:
      '{ id, createdAt, severity, lights[], detections[] (boxes in photo pixels), suggestedService, explanation, image, model }',
  })
  @ApiServiceUnavailableResponse({
    description:
      'The detector is not trained yet, or the ML service is not configured / down',
  })
  @ApiForbiddenResponse({ description: 'Not a CUSTOMER' })
  scan(
    @CurrentUser() user: AuthUser,
    @UploadedFile(warningPhotoPipe) file: Express.Multer.File,
  ) {
    return this.warningLights.scan(user, file);
  }

  @Get('scans')
  @ApiOperation({ summary: 'CUSTOMER: my warning-light scans, newest first' })
  history(@CurrentUser() user: AuthUser, @Query() query: PaginationQueryDto) {
    return this.warningLights.history(user, query);
  }
}
