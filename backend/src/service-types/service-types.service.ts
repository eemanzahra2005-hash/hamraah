// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ServiceCode } from '../common/enums';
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
}
