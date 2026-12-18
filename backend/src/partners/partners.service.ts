// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, DeepPartial, Repository } from 'typeorm';
import { PartnerType, ServiceCode, VerificationStatus } from '../common/enums';
import { reopenIfRejected } from '../common/verification';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { ServiceTypesService } from '../service-types/service-types.service';
import { UploadsService } from '../uploads/uploads.service';
import { User } from '../users/entities/user.entity';
import { UpdatePartnerDto } from './dto/update-partner.dto';
import { Partner } from './entities/partner.entity';
import {
  checkPartnerServices,
  DEFAULT_PARTNER_SERVICES,
} from './partner-services';

@Injectable()
export class PartnersService {
  constructor(
    @InjectRepository(Partner)
    private readonly partnersRepo: Repository<Partner>,
    // The partner's own riders / mechanics ("my providers")
    @InjectRepository(ProviderProfile)
    private readonly providersRepo: Repository<ProviderProfile>,
    // For the registration transaction (User + Partner together)
    private readonly dataSource: DataSource,
    private readonly uploadsService: UploadsService,
    // Day 11: turns service codes into ServiceType rows (partner services)
    private readonly serviceTypesService: ServiceTypesService,
  ) {}

  // ---------- Public ----------

  // GET /api/partners?type=PETROL_PUMP: approved businesses for the map.
  // select = only the public columns; the owner, the uploaded document and
  // the admin's notes are never sent to anonymous visitors.
  findApproved(type?: PartnerType) {
    return this.partnersRepo.find({
      select: {
        id: true,
        businessName: true,
        type: true,
        area: true,
        address: true,
        lat: true,
        lng: true,
        phone: true,
      },
      where: {
        verificationStatus: VerificationStatus.APPROVED,
        owner: { isActive: true }, // hide businesses whose owner was blocked
        ...(type ? { type } : {}),
      },
      order: { businessName: 'ASC' },
    });
  }

  // ---------- Used by ApprovedGuard, AuthService and ProvidersService ----------

  findByOwner(ownerId: string) {
    return this.partnersRepo.findOne({ where: { owner: { id: ownerId } } });
  }

  findById(id: string) {
    return this.partnersRepo.findOneBy({ id });
  }

  // POST /api/auth/register/partner. The User and the Partner are saved in
  // ONE transaction: if the partner row fails, the user row is rolled back,
  // so there is never a PARTNER login without a business.
  // Day 11: serviceCodes = "services offered" (checked against the type;
  // left out = the default services of that type).
  async createWithOwner(
    ownerData: DeepPartial<User>,
    partnerData: DeepPartial<Partner> & { type: PartnerType },
    serviceCodes?: ServiceCode[],
  ) {
    // Checked BEFORE the transaction: a wrong service list creates nothing
    const services = await this.serviceTypesFor(
      partnerData.type,
      serviceCodes ?? [...DEFAULT_PARTNER_SERVICES[partnerData.type]],
    );
    return this.dataSource.transaction(async (manager) => {
      const owner = await manager.save(manager.create(User, ownerData));

      const partner = manager.create(Partner, partnerData);
      partner.services = services; // fills the partner_services join table
      partner.owner = { id: owner.id } as User; // the id is enough for the foreign key
      partner.verificationStatus = VerificationStatus.PENDING;
      await manager.save(partner);

      return { owner, partner };
    });
  }

  // ---------- The logged-in partner (/api/partners/me) ----------

  // Day 11: with the services, and open while PENDING / REJECTED too (the
  // onboarding and status screen need the business and the admin's reason)
  async getMine(ownerId: string) {
    const partner = await this.partnersRepo.findOne({
      where: { owner: { id: ownerId } },
      relations: { services: true },
    });
    if (!partner) {
      throw new NotFoundException('No business is linked to this account');
    }
    return partner;
  }

  // PATCH /api/partners/me
  async updateMine(ownerId: string, dto: UpdatePartnerDto) {
    const partner = await this.getMine(ownerId);
    if (dto.businessName !== undefined) partner.businessName = dto.businessName;
    if (dto.area !== undefined) partner.area = dto.area;
    if (dto.address !== undefined) partner.address = dto.address;
    if (dto.lat !== undefined) partner.lat = dto.lat;
    if (dto.lng !== undefined) partner.lng = dto.lng;
    if (dto.businessPhone !== undefined) partner.phone = dto.businessPhone;
    if (dto.services !== undefined) {
      // Day 11: the type never changes, so the rule uses the saved type
      partner.services = await this.serviceTypesFor(partner.type, dto.services);
    }
    return this.partnersRepo.save(partner);
  }

  // POST /api/partners/me/documents (allowed while PENDING or REJECTED:
  // the document is what the admin looks at before approving)
  async uploadDocument(ownerId: string, file: Express.Multer.File) {
    const partner = await this.getMine(ownerId);
    const oldUrl = partner.documentUrl;

    const newUrl = await this.uploadsService.saveDocument(file, 'partner');
    partner.documentUrl = newUrl;
    reopenIfRejected(partner); // REJECTED -> PENDING: the partner applies again

    try {
      await this.partnersRepo.save(partner);
    } catch (error) {
      await this.uploadsService.deleteDocument(newUrl); // no orphan file
      throw error;
    }
    await this.uploadsService.deleteDocument(oldUrl); // replaced, not needed
    return partner;
  }

  // Day 11: codes -> ServiceType rows, after the type rule (400 if a
  // service does not fit, or is switched off by the admin)
  private async serviceTypesFor(type: PartnerType, codes: ServiceCode[]) {
    const wanted = checkPartnerServices(type, codes);
    const found = await this.serviceTypesService.findByCodes(wanted);
    const missing = wanted.filter(
      (code) => !found.some((serviceType) => serviceType.code === code),
    );
    if (missing.length > 0) {
      throw new BadRequestException(
        `These services are not available right now: ${missing.join(', ')}`,
      );
    }
    return found;
  }

  // GET /api/partners/me/providers: riders / mechanics working for me.
  // select keeps what an employer needs; the CNIC number and the provider's
  // own documents stay private (only the admin sees them).
  async findMyProviders(ownerId: string) {
    const partner = await this.getMine(ownerId);
    return this.providersRepo.find({
      select: {
        id: true,
        vehicleType: true,
        verificationStatus: true,
        isOnline: true,
        currentLat: true,
        currentLng: true,
        ratingAvg: true,
        ratingCount: true,
        createdAt: true,
        user: { id: true, name: true, phone: true },
        services: { id: true, code: true, name: true },
      },
      where: { partner: { id: partner.id } },
      relations: { user: true, services: true },
      order: { createdAt: 'ASC' },
    });
  }

  // PATCH /api/partners/me/providers/:id/remove: the provider stops working
  // for this business. The search only looks at MY providers, so someone
  // else's provider gives 404, like an id that does not exist.
  async removeMyProvider(ownerId: string, providerId: string) {
    const partner = await this.getMine(ownerId);
    const provider = await this.providersRepo.findOne({
      where: { id: providerId, partner: { id: partner.id } },
      relations: { user: true },
    });
    if (!provider) {
      throw new NotFoundException(
        'This provider does not work for your business',
      );
    }

    // Unlink and take offline: a fuel rider without a pump cannot deliver
    // fuel, so they cannot go online again until they offer other services.
    provider.partner = null;
    provider.isOnline = false;
    await this.providersRepo.save(provider);

    return {
      message: `${provider.user.name} no longer works for ${partner.businessName}`,
      providerId: provider.id,
    };
  }
}
