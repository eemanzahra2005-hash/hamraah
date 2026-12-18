// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ServiceCode } from '../common/enums';
import { UpdateServiceTypeDto } from './dto/update-service-type.dto';
import { ServiceType } from './entities/service-type.entity';

@Injectable()
export class ServiceTypesService {
  constructor(
    @InjectRepository(ServiceType)
    private readonly serviceTypesRepo: Repository<ServiceType>,
  ) {}

  // Only active services, cheapest first
  findActive() {
    return this.serviceTypesRepo.find({
      where: { isActive: true },
      order: { baseFee: 'ASC' },
    });
  }

  // Day 4: the service a customer wants to book. A service switched off by
  // the admin cannot be quoted or booked (400).
  async findActiveByCode(code: ServiceCode) {
    const serviceType = await this.serviceTypesRepo.findOneBy({
      code,
      isActive: true,
    });
    if (!serviceType) {
      throw new BadRequestException(`${code} is not available right now`);
    }
    return serviceType;
  }

  // Active services with these codes, e.g. ['FUEL', 'TYRE'] (used when a
  // provider registers or changes services). In(...) = SQL "code IN (...)".
  findByCodes(codes: ServiceCode[]) {
    return this.serviceTypesRepo.find({
      where: { code: In(codes), isActive: true },
    });
  }

  // ---------- Day 11: admin pricing ----------

  // GET /api/admin/service-types: all of them, switched off ones too
  findAll() {
    return this.serviceTypesRepo.find({ order: { baseFee: 'ASC' } });
  }

  // PATCH /api/admin/service-types/:code. Quotes read the fees from this
  // table every time, so the next quote uses them; booked requests keep
  // the price they were booked with (priceEstimate is stored on the request).
  async updatePrices(code: ServiceCode, dto: UpdateServiceTypeDto) {
    if (dto.baseFee === undefined && dto.perKmRate === undefined) {
      throw new BadRequestException('Send baseFee and/or perKmRate');
    }
    const serviceType = await this.serviceTypesRepo.findOneBy({ code });
    if (!serviceType) throw new NotFoundException(`Service ${code} not found`);
    if (dto.baseFee !== undefined) serviceType.baseFee = dto.baseFee;
    if (dto.perKmRate !== undefined) serviceType.perKmRate = dto.perKmRate;
    return this.serviceTypesRepo.save(serviceType);
  }
}
