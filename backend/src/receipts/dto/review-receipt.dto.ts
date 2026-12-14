// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { ReceiptCheckStatus } from '../../common/enums';
import { trim } from '../../common/validation';

const DECISIONS = [ReceiptCheckStatus.MATCH, ReceiptCheckStatus.MISMATCH];

// Body of PATCH /api/admin/requests/:id/receipt-check: the admin looked at
// the photo of an UNREADABLE receipt and decides (UNREADABLE is not a decision)
export class ReviewReceiptDto {
  @ApiProperty({ enum: DECISIONS, example: ReceiptCheckStatus.MATCH })
  @IsIn(DECISIONS, { message: 'status must be MATCH or MISMATCH' })
  status: ReceiptCheckStatus.MATCH | ReceiptCheckStatus.MISMATCH;

  @ApiProperty({
    example: 'Photo is blurry but 3.00 L and Rs 796.35 are visible.',
    minLength: 3,
    maxLength: 300,
  })
  @Transform(trim)
  @IsString()
  @Length(3, 300)
  note: string;

  @ApiPropertyOptional({ example: 3, description: 'Litres the admin read' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  litresRead?: number;

  @ApiPropertyOptional({ example: 796.35, description: 'PKR the admin read' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100000)
  amountRead?: number;
}
