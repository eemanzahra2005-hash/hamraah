// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, DeepPartial, In, Repository } from 'typeorm';
import { RegisterProviderDto } from '../auth/dto/register-provider.dto';
import {
  ProviderDocumentType,
  ServiceCode,
  VerificationStatus,
} from '../common/enums';
import { reopenIfRejected } from '../common/verification';
import { GeoPoint, GeoService } from '../geo/geo.service';
import { LocationDto } from '../geo/location.dto';
import { LiveUpdatesService } from '../notifications/live-updates.service';
import { PartnersService } from '../partners/partners.service';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { JOB_STATUSES } from '../requests/request-state-machine';
import { ServiceTypesService } from '../service-types/service-types.service';
import { UploadsService } from '../uploads/uploads.service';
import { User } from '../users/entities/user.entity';
import { NearbyProviderDto } from './dto/nearby-provider.dto';
import { UpdateProviderDto } from './dto/update-provider.dto';
import { ProviderProfile } from './entities/provider-profile.entity';
import { assertFuelRiderRule, assertProviderCanWork } from './provider-rules';

// Nearby search: default and largest radius (km), and at most 20 results
export const DEFAULT_RADIUS_KM = 10;
export const MAX_RADIUS_KM = 50;
export const NEARBY_LIMIT = 20;

// 33.712134 -> 33.712 (3 decimals), 0.3187 -> 0.32 (2 decimals)
const round = (value: number, decimals: number) =>
  Math.round(value * 10 ** decimals) / 10 ** decimals;

// The registration fields this service needs (RegisterProviderDto has them)
type NewProviderDetails = Pick<
  RegisterProviderDto,
  'services' | 'vehicleType' | 'cnicNumber' | 'partnerId'
>;

@Injectable()
export class ProvidersService {
  constructor(
    @InjectRepository(ProviderProfile)
    private readonly providersRepo: Repository<ProviderProfile>,
    // Day 4: "do I have an active job?" before going offline
    @InjectRepository(ServiceRequest)
    private readonly requestsRepo: Repository<ServiceRequest>,
    private readonly dataSource: DataSource,
    // Other modules' services, injected through their exports
    private readonly partnersService: PartnersService,
    private readonly serviceTypesService: ServiceTypesService,
    private readonly geoService: GeoService,
    private readonly uploadsService: UploadsService,
    // Day 5: share the rider's position with the customer on the live map
    private readonly liveUpdates: LiveUpdatesService,
  ) {}

  // ---------- Used by ApprovedGuard ----------

  findByUser(userId: string) {
    return this.providersRepo.findOne({ where: { user: { id: userId } } });
  }

  // ---------- Registration (POST /api/auth/register/provider) ----------

  async createWithUser(
    userData: DeepPartial<User>,
    details: NewProviderDetails,
  ) {
    // 1. Every check runs BEFORE anything is saved
    const services = await this.getServiceTypes(details.services);
    const partner = details.partnerId
      ? await this.getPartner(details.partnerId)
      : null;
    assertProviderCanWork(details.services, partner); // fuel rule + approved business
    if (await this.providersRepo.existsBy({ cnicNumber: details.cnicNumber })) {
      throw new ConflictException(
        'A provider with this CNIC number is already registered',
      );
    }

    // 2. User + profile in ONE transaction (both rows or neither).
    //    Saving "services" fills the provider_services join table (many-to-many).
    const user = await this.dataSource.transaction(async (manager) => {
      const newUser = await manager.save(manager.create(User, userData));
      await manager.save(
        manager.create(ProviderProfile, {
          user: { id: newUser.id },
          partner,
          services,
          vehicleType: details.vehicleType,
          cnicNumber: details.cnicNumber,
          verificationStatus: VerificationStatus.PENDING,
          isOnline: false,
        }),
      );
      return newUser;
    });

    return { user, provider: await this.getMine(user.id) };
  }

  // ---------- The logged-in provider (/api/providers/me) ----------

  // My profile with my services and a SHORT view of my partner
  // (the partner's documents and admin notes are not included)
  async getMine(userId: string) {
    const provider = await this.providersRepo
      .createQueryBuilder('provider')
      .innerJoin('provider.user', 'user') // only used by the WHERE below
      .leftJoinAndSelect('provider.services', 'service')
      .leftJoin('provider.partner', 'partner')
      .addSelect([
        'partner.id',
        'partner.businessName',
        'partner.type',
        'partner.area',
        'partner.phone',
        'partner.verificationStatus',
      ])
      .where('user.id = :userId', { userId })
      .getOne();
    if (!provider) {
      throw new NotFoundException(
        'No provider profile is linked to this account',
      );
    }
    return provider;
  }

  // PATCH /api/providers/me: services and/or vehicleType
  async updateMine(userId: string, dto: UpdateProviderDto) {
    const provider = await this.getMine(userId);
    if (dto.services !== undefined) {
      const services = await this.getServiceTypes(dto.services);
      assertFuelRiderRule(dto.services, provider.partner); // adding FUEL needs a pump
      provider.services = services;
    }
    if (dto.vehicleType !== undefined) provider.vehicleType = dto.vehicleType;
    // Day 10: vehicle details from the onboarding wizard / profile page
    if (dto.vehicleNumber !== undefined) {
      provider.vehicleNumber = dto.vehicleNumber;
    }
    if (dto.vehicleModel !== undefined)
      provider.vehicleModel = dto.vehicleModel;

    await this.providersRepo.save(provider);
    return this.getMine(userId);
  }

  // PATCH /api/providers/me/availability (approved providers only)
  async setAvailability(userId: string, isOnline: boolean) {
    const provider = await this.getMine(userId);

    // Going online re-checks the rules: e.g. a fuel rider whose pump was
    // rejected, or who was removed by the pump, cannot take fuel jobs.
    if (isOnline) {
      assertProviderCanWork(this.codesOf(provider), provider.partner);
    } else {
      // Day 4: job routes need the provider online, so going offline in the
      // middle of a job would leave the customer stuck. Finish it first.
      const activeJob = await this.requestsRepo.findOne({
        where: { providerId: provider.id, status: In(JOB_STATUSES) },
        select: { id: true, status: true },
      });
      if (activeJob) {
        throw new ConflictException(
          `You have an active job (${activeJob.status}, request ${activeJob.id}). Complete it before going offline.`,
        );
      }
    }
    await this.providersRepo.update(provider.id, { isOnline });

    let message = 'You are offline. You will not receive new jobs.';
    if (isOnline) {
      message =
        provider.currentLat === null
          ? 'You are online. Send your location (PATCH /api/providers/me/location) so customers can find you.'
          : 'You are online and visible to nearby customers.';
    }
    return { isOnline, message };
  }

  // PATCH /api/providers/me/location (approved providers, only while online)
  async updateLocation(userId: string, { lat, lng }: LocationDto) {
    const provider = await this.findByUser(userId);
    if (!provider) {
      throw new NotFoundException(
        'No provider profile is linked to this account',
      );
    }
    if (!provider.isOnline) {
      throw new BadRequestException(
        'You are offline. Go online (PATCH /api/providers/me/availability) before sharing your location.',
      );
    }
    await this.providersRepo.update(provider.id, {
      currentLat: lat,
      currentLng: lng,
    });
    // Day 9: during a job the position is also saved ON the request (its
    // last location + time), like PATCH /requests/:id/location does
    await this.requestsRepo.update(
      { providerId: provider.id, status: In([...JOB_STATUSES]) },
      { providerLat: lat, providerLng: lng, providerLocationAt: new Date() },
    );
    // Day 5: if I am on a job, everyone watching it (room request:<id>) gets
    // a "provider:location" event, so the customer's map moves in real time.
    // Saved first and broadcast second: a broken socket never loses the
    // position, and the frontend can still poll GET /api/requests/:id.
    const activeRequestId = await this.liveUpdates.providerMoved(
      provider.id,
      lat,
      lng,
    );
    return {
      isOnline: true,
      currentLat: lat,
      currentLng: lng,
      activeRequestId, // null when no job is running (nothing broadcast)
    };
  }

  // POST /api/providers/me/documents (allowed while PENDING or REJECTED)
  // Day 10: ?type=CNIC_FRONT|CNIC_BACK|LICENCE|PHOTO saves the file in that
  // slot of "documents"; without a type it is the Day 3 single document.
  async uploadDocument(
    userId: string,
    file: Express.Multer.File,
    type?: ProviderDocumentType,
  ) {
    const provider = await this.findByUser(userId);
    if (!provider) {
      throw new NotFoundException(
        'No provider profile is linked to this account',
      );
    }
    // Checked BEFORE saving, so a refused file never reaches the disk.
    // file.mimetype is the REAL type (ParseFilePipe read the file's bytes).
    if (
      type === ProviderDocumentType.PHOTO &&
      !file.mimetype.startsWith('image/')
    ) {
      throw new BadRequestException(
        'The profile photo must be a JPG, PNG or WEBP image (not a PDF)',
      );
    }
    const oldUrl = type
      ? (provider.documents?.[type] ?? null)
      : provider.documentUrl;

    const newUrl = await this.uploadsService.saveDocument(file, 'provider');
    if (type) {
      // A NEW object (spread), not a change inside the old one: TypeORM
      // then sees that the JSONB column changed and saves it
      provider.documents = { ...provider.documents, [type]: newUrl };
    } else {
      provider.documentUrl = newUrl;
    }
    reopenIfRejected(provider); // REJECTED -> PENDING: the provider applies again

    try {
      await this.providersRepo.save(provider);
    } catch (error) {
      await this.uploadsService.deleteDocument(newUrl); // no orphan file
      throw error;
    }
    await this.uploadsService.deleteDocument(oldUrl);
    return this.getMine(userId);
  }

  // ---------- Public: GET /api/providers/nearby ----------

  // Online + approved providers near a point, nearest first.
  // SQL does the filtering (uses the isOnline index); GeoService then works
  // out the exact Haversine distance, drops those outside the radius and sorts.
  async findNearby(
    origin: GeoPoint,
    service: ServiceCode | undefined,
    radiusKm = DEFAULT_RADIUS_KM,
  ): Promise<NearbyProviderDto[]> {
    if (!(radiusKm > 0 && radiusKm <= MAX_RADIUS_KM)) {
      throw new BadRequestException(
        `radiusKm must be more than 0 and at most ${MAX_RADIUS_KM}`,
      );
    }

    const providers = await this.availableProvidersQuery(service).getMany();
    const nearest = this.geoService.sortByDistance(
      origin,
      providers,
      // never null here: the query above skips providers without a location
      (p) => ({ lat: p.currentLat as number, lng: p.currentLng as number }),
      radiusKm,
    );

    return nearest.slice(0, NEARBY_LIMIT).map(({ item, distanceKm }) => ({
      id: item.id,
      name: item.user.name,
      vehicleType: item.vehicleType,
      services: this.codesOf(item),
      partner: item.partner
        ? {
            id: item.partner.id,
            businessName: item.partner.businessName,
            type: item.partner.type,
          }
        : null,
      ratingAvg: item.ratingAvg,
      ratingCount: item.ratingCount,
      lat: round(item.currentLat as number, 3),
      lng: round(item.currentLng as number, 3),
      distanceKm: round(distanceKm, 2),
    }));
  }

  // Providers who can work RIGHT NOW: online, approved, active account, a
  // known location, and independent or working for an approved business.
  // Day 4: shared by the public map (findNearby above) and the dispatcher
  // (DispatchService adds "not busy" to it), so both follow the same rules.
  // Returns a QueryBuilder, so each caller can add selects and conditions.
  availableProvidersQuery(service?: ServiceCode) {
    const query = this.providersRepo
      .createQueryBuilder('provider')
      .innerJoin('provider.user', 'user')
      .addSelect(['user.id', 'user.name'])
      .leftJoinAndSelect('provider.services', 'service')
      .leftJoin('provider.partner', 'partner')
      .addSelect(['partner.id', 'partner.businessName', 'partner.type'])
      .where('provider.isOnline = true')
      .andWhere('provider.verificationStatus = :providerStatus', {
        providerStatus: VerificationStatus.APPROVED,
      })
      .andWhere('provider.currentLat IS NOT NULL')
      .andWhere('provider.currentLng IS NOT NULL')
      .andWhere('user.isActive = true')
      // Independent, or working for a business that is still approved.
      // Two parameters, not one: PostgreSQL makes a separate enum type per
      // table, and one parameter cannot be compared with both types.
      .andWhere(
        '(partner.id IS NULL OR partner.verificationStatus = :partnerStatus)',
        { partnerStatus: VerificationStatus.APPROVED },
      );

    // A second join on services ONLY for filtering, so the selected
    // "service" join above still returns ALL services of each provider.
    if (service) {
      query.innerJoin('provider.services', 'wanted', 'wanted.code = :service', {
        service,
      });
    }
    return query;
  }

  // ---------- Helpers ----------

  private codesOf(provider: ProviderProfile): ServiceCode[] {
    return provider.services.map((service) => service.code);
  }

  // ["FUEL", "TYRE"] -> ServiceType rows. A code that is unknown or switched
  // off by the admin is refused with 400.
  private async getServiceTypes(codes: ServiceCode[]) {
    const found = await this.serviceTypesService.findByCodes(codes);
    const missing = codes.filter(
      (code) => !found.some((serviceType) => serviceType.code === code),
    );
    if (missing.length > 0) {
      throw new BadRequestException(
        `These services are not available right now: ${missing.join(', ')}`,
      );
    }
    return found;
  }

  private async getPartner(partnerId: string) {
    const partner = await this.partnersService.findById(partnerId);
    if (!partner) {
      throw new NotFoundException(
        'Partner not found. Pick a petrol pump or workshop from GET /api/partners',
      );
    }
    return partner;
  }
}
