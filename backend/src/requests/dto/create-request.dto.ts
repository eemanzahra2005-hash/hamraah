// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, Length } from 'class-validator';
import { trim } from '../../common/validation';
import { QuoteRequestDto } from './quote-request.dto';

// DTO for POST /api/requests: the same fields as the quote (inheritance),
// plus the written address and an optional provider chosen from the quote.
export class CreateRequestDto extends QuoteRequestDto {
  @ApiProperty({
    example: 'Jinnah Avenue, near Centaurus Mall, Blue Area, Islamabad',
    minLength: 5,
    maxLength: 255,
    description: 'Where exactly the customer is waiting (landmark helps)',
  })
  @Transform(trim)
  @IsString()
  @Length(5, 255)
  address: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'A providerId from the quote. That provider gets the offer first; if they are ' +
      'no longer available, the nearest provider is offered the job instead.',
  })
  @IsOptional()
  @IsUUID('all', {
    message: 'preferredProviderId must be a providerId from the quote',
  })
  preferredProviderId?: string;
}
