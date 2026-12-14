// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { VehicleType } from '../common/enums';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { Vehicle } from './entities/vehicle.entity';
import { VehicleSpec } from './entities/vehicle-spec.entity';

@Injectable()
export class VehiclesService {
  constructor(
    @InjectRepository(VehicleSpec)
    private readonly specsRepo: Repository<VehicleSpec>,
    @InjectRepository(Vehicle)
    private readonly vehiclesRepo: Repository<Vehicle>,
  ) {}

  // Vehicle catalogue, optionally only cars or only bikes
  findSpecs(type?: VehicleType) {
    return this.specsRepo.find({
      where: type ? { type } : {},
      order: { type: 'ASC', make: 'ASC', model: 'ASC' },
    });
  }

  // ---------- The logged-in customer's own vehicles ----------

  // GET /api/vehicles/my. relations: spec = also load make, model, engine,
  // fuel type, tank and tyre size (a JOIN), so the app can show them.
  findMine(ownerId: string) {
    return this.vehiclesRepo.find({
      where: { ownerId },
      relations: { spec: true },
      order: { createdAt: 'ASC' },
    });
  }

  // POST /api/vehicles
  async create(ownerId: string, dto: CreateVehicleDto) {
    const spec = await this.getSpec(dto.specId);
    await this.ensurePlateIsFree(dto.plateNumber);

    const vehicle = this.vehiclesRepo.create({
      ownerId,
      spec,
      year: dto.year,
      plateNumber: dto.plateNumber,
      colour: dto.colour,
    });
    return this.vehiclesRepo.save(vehicle);
  }

  // PATCH /api/vehicles/:id
  async update(ownerId: string, id: string, dto: UpdateVehicleDto) {
    const vehicle = await this.findOwnedVehicle(ownerId, id);

    if (dto.specId !== undefined && dto.specId !== vehicle.spec.id) {
      vehicle.spec = await this.getSpec(dto.specId);
    }
    if (
      dto.plateNumber !== undefined &&
      dto.plateNumber !== vehicle.plateNumber
    ) {
      await this.ensurePlateIsFree(dto.plateNumber);
      vehicle.plateNumber = dto.plateNumber;
    }
    if (dto.year !== undefined) vehicle.year = dto.year;
    if (dto.colour !== undefined) vehicle.colour = dto.colour;

    return this.vehiclesRepo.save(vehicle);
  }

  // DELETE /api/vehicles/:id
  async remove(ownerId: string, id: string) {
    const vehicle = await this.findOwnedVehicle(ownerId, id);
    try {
      await this.vehiclesRepo.remove(vehicle);
    } catch (error) {
      // 23503 = foreign key violation: a service request still uses this vehicle
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string }).code === '23503'
      ) {
        throw new ConflictException(
          'This vehicle has service requests, so it cannot be deleted',
        );
      }
      throw error;
    }
    return { message: 'Vehicle deleted' };
  }

  // ---------- Helpers ----------

  // Ownership check (authorization on the DATA, not only on the role):
  // RolesGuard already checked "is a CUSTOMER"; here we check "is it YOURS".
  // 404 = no such vehicle, 403 = it exists but belongs to someone else.
  // Public since Day 4: a service request may only use one of MY vehicles.
  async findOwnedVehicle(ownerId: string, id: string) {
    const vehicle = await this.vehiclesRepo.findOne({
      where: { id },
      relations: { spec: true },
    });
    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }
    if (vehicle.ownerId !== ownerId) {
      throw new ForbiddenException('You can only change your own vehicles');
    }
    return vehicle;
  }

  private async getSpec(specId: string) {
    const spec = await this.specsRepo.findOneBy({ id: specId });
    if (!spec) {
      throw new NotFoundException(
        'Vehicle model not found. Pick one from /api/vehicle-specs',
      );
    }
    return spec;
  }

  // plateNumber is unique in the database. Checking first gives a clear 409
  // message instead of a database error.
  private async ensurePlateIsFree(plateNumber: string) {
    if (await this.vehiclesRepo.existsBy({ plateNumber })) {
      throw new ConflictException(
        `A vehicle with plate ${plateNumber} is already registered`,
      );
    }
  }
}
