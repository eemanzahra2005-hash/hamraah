// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsOptional } from 'class-validator';
import { PartnerType } from '../../common/enums';
import { toUpperCase } from '../../common/validation';

// DTO for the public map: GET /api/partners?type=PETROL_PUMP
export class QueryPartnersDto {
  @ApiPropertyOptional({
    enum: PartnerType,
    description: 'Only petrol pumps or only workshops',
  })
  @IsOptional()
  @Transform(toUpperCase) // ?type=petrol_pump works too
  @IsEnum(PartnerType, { message: 'type must be PETROL_PUMP or WORKSHOP' })
  type?: PartnerType;
}
