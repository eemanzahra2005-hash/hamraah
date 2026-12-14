// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable } from '@nestjs/common';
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

  // Active services with these codes, e.g. ['FUEL', 'TYRE'] (used when a
  // provider registers or changes services). In(...) = SQL "code IN (...)".
  findByCodes(codes: ServiceCode[]) {
    return this.serviceTypesRepo.find({
      where: { code: In(codes), isActive: true },
    });
  }
}
