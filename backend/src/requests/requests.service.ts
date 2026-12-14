// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ServiceRequest } from './entities/service-request.entity';

@Injectable()
export class RequestsService {
  constructor(
    @InjectRepository(ServiceRequest)
    private readonly requestsRepo: Repository<ServiceRequest>,
  ) {}

  // One request with everything the tracking screen needs
  findById(id: string) {
    return this.requestsRepo.findOne({
      where: { id },
      relations: {
        customer: true,
        vehicle: { spec: true },
        serviceType: true,
        provider: { user: true },
        partner: true,
        history: true,
      },
      order: { history: { createdAt: 'ASC' } },
    });
  }
}
