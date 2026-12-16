// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../common/enums';
import { AI_PROVIDER } from './ai.constants';
import { VoiceIntentDto, VoiceIntentResponseDto } from './dto/voice-intent.dto';
import type { IntentProvider } from './intent-provider.interface';

// Day 6: "Hey Hamraah, mera tyre puncture ho gaya" -> a pre-filled booking
@ApiTags('AI')
@ApiBearerAuth()
@Controller('ai')
export class AiController {
  // @Inject(token) straight into the controller: it gets Gemini or the
  // rules (chosen once at startup by the useFactory in AiModule)
  constructor(@Inject(AI_PROVIDER) private readonly ai: IntentProvider) {}

  @Roles(Role.CUSTOMER)
  // Each Gemini call counts against the free quota
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('voice-intent')
  @HttpCode(HttpStatus.OK) // nothing is created
  @ApiOperation({
    summary:
      'CUSTOMER: turn a spoken sentence (Urdu, Roman Urdu or English) into a service, litres, problem, tyre, vehicle and place',
  })
  @ApiOkResponse({ type: VoiceIntentResponseDto })
  @ApiBadRequestResponse({
    description: 'Empty text, over 500 characters, or lang not ur / en',
  })
  @ApiForbiddenResponse({ description: 'Not a CUSTOMER' })
  voiceIntent(@Body() dto: VoiceIntentDto) {
    return this.ai.detect(dto.text, dto.lang);
  }
}
