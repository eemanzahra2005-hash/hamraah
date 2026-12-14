// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VerificationStatus } from '../common/enums';
import { ProviderProfile } from './entities/provider-profile.entity';

@Injectable()
export class ProvidersService {
  constructor(
    @InjectRepository(ProviderProfile)
    private readonly providersRepo: Repository<ProviderProfile>,
  ) {}

  // Approved providers who are online right now (uses the isOnline index).
  // Later this is filtered by service and sorted by distance to find the nearest one.
  findOnline() {
    return this.providersRepo.find({
      where: {
        isOnline: true,
        verificationStatus: VerificationStatus.APPROVED,
      },
      relations: { user: true, services: true, partner: true },
    });
  }
}
