// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PartnerType, VerificationStatus } from '../common/enums';
import { Partner } from './entities/partner.entity';

@Injectable()
export class PartnersService {
  constructor(
    @InjectRepository(Partner)
    private readonly partnersRepo: Repository<Partner>,
  ) {}

  // Approved pumps / workshops (used later to pick the nearest pump for a fuel order)
  findApproved(type?: PartnerType) {
    return this.partnersRepo.find({
      where: {
        verificationStatus: VerificationStatus.APPROVED,
        ...(type ? { type } : {}),
      },
      order: { businessName: 'ASC' },
    });
  }
}
