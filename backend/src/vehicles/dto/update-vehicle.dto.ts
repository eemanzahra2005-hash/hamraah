// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { PartialType } from '@nestjs/swagger';
import { CreateVehicleDto } from './create-vehicle.dto';

// DTO for PATCH /api/vehicles/:id: the same fields and rules as
// CreateVehicleDto, but every field is optional (PartialType).
export class UpdateVehicleDto extends PartialType(CreateVehicleDto) {}
