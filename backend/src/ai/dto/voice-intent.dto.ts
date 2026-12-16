// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import {
  MechanicProblem,
  ServiceCode,
  TyrePosition,
  TyreProblem,
  VehicleType,
} from '../../common/enums';
import { trim } from '../../common/validation';
import { MAX_VOICE_TEXT, VOICE_LANGS, type VoiceLang } from '../ai.constants';

// POST /api/ai/voice-intent. The phone turns speech into text first
// (e.g. the browser's Web Speech API), so the server only gets text.
export class VoiceIntentDto {
  @ApiProperty({
    example:
      'Mera petrol khatam ho gaya hai, 3 litre chahiye, F-7 Markaz ke paas',
    maxLength: MAX_VOICE_TEXT,
  })
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'text must not be empty' })
  @MaxLength(MAX_VOICE_TEXT)
  text: string;

  @ApiProperty({
    enum: VOICE_LANGS,
    example: 'ur',
    description: 'ur = Urdu or Roman Urdu, en = English (only a hint)',
  })
  @IsIn(VOICE_LANGS, { message: 'lang must be ur or en' })
  lang: VoiceLang;
}

// The answer, for Swagger (the providers return the same shape)
export class VoiceIntentResponseDto {
  @ApiProperty({
    enum: ServiceCode,
    nullable: true,
    example: ServiceCode.FUEL,
    description: 'null = not understood',
  })
  serviceCode: ServiceCode | null;

  @ApiPropertyOptional({ example: 3, description: 'FUEL only' })
  litres?: number;

  @ApiPropertyOptional({
    enum: [...Object.values(TyreProblem), ...Object.values(MechanicProblem)],
    description: 'TYRE or MECHANIC only',
  })
  problem?: TyreProblem | MechanicProblem;

  @ApiPropertyOptional({ enum: TyrePosition, description: 'TYRE only' })
  tyrePosition?: TyrePosition;

  @ApiPropertyOptional({ enum: VehicleType })
  vehicleType?: VehicleType;

  @ApiPropertyOptional({ example: 'F-7 Markaz' })
  placeText?: string;

  @ApiProperty({ example: 0.75, minimum: 0, maximum: 1 })
  confidence: number;

  @ApiProperty({
    enum: ['gemini', 'rules'],
    example: 'rules',
    description: 'rules = no GEMINI_API_KEY, or Gemini failed',
  })
  provider: 'gemini' | 'rules';
}
