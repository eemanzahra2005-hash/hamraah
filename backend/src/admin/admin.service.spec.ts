// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Unit tests for the admin approval logic. The TypeORM repositories are
// replaced by jest mocks (getRepositoryToken), so no database is needed.
// Day 5: EarningsService and the service_requests repository are mocked too.
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuthUser } from '../auth/interfaces/auth-user.interface';
import {
  PartnerType,
  Role,
  ServiceCode,
  VerificationStatus,
} from '../common/enums';
import { Partner } from '../partners/entities/partner.entity';
import { EarningsService } from '../payments/earnings.service';
import { ProviderProfile } from '../providers/entities/provider-profile.entity';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { User } from '../users/entities/user.entity';
import { AdminService } from './admin.service';

describe('AdminService (approval logic)', () => {
  let service: AdminService;

  // save() returns what it was given, like TypeORM does after an INSERT/UPDATE
  const partnersRepo = {
    findOneBy: jest.fn(),
    save: jest.fn((entity: object) => Promise.resolve(entity)),
    countBy: jest.fn(),
  };
  const providersRepo = {
    findOne: jest.fn(),
    save: jest.fn((entity: object) => Promise.resolve(entity)),
    update: jest.fn(),
    countBy: jest.fn(),
  };
  const usersRepo = { createQueryBuilder: jest.fn() };
  const requestsRepo = { createQueryBuilder: jest.fn() };
  const earningsService = { revenue: jest.fn() };

  const admin: AuthUser = {
    id: 'admin-1',
    name: 'Hamraah Admin',
    email: 'admin@hamraah.pk',
    role: Role.ADMIN,
  };

  // Fresh test data for every test (the service changes these objects)
  const pendingPartner = () =>
    ({
      id: 'partner-1',
      businessName: 'Go Petroleum I-10 Markaz',
      type: PartnerType.PETROL_PUMP,
      verificationStatus: VerificationStatus.PENDING,
      verifiedBy: null,
      verifiedAt: null,
      rejectionReason: null,
    }) as Partner;

  const pendingFuelRider = (pumpStatus: VerificationStatus) =>
    ({
      id: 'provider-1',
      verificationStatus: VerificationStatus.PENDING,
      isOnline: false,
      services: [{ code: ServiceCode.FUEL }],
      partner: {
        businessName: 'Shell F-8 Markaz Fuel Station',
        type: PartnerType.PETROL_PUMP,
        verificationStatus: pumpStatus,
      },
    }) as ProviderProfile;

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: getRepositoryToken(User), useValue: usersRepo },
        { provide: getRepositoryToken(Partner), useValue: partnersRepo },
        {
          provide: getRepositoryToken(ProviderProfile),
          useValue: providersRepo,
        },
        {
          provide: getRepositoryToken(ServiceRequest),
          useValue: requestsRepo,
        },
        { provide: EarningsService, useValue: earningsService },
      ],
    }).compile();
    service = moduleRef.get(AdminService);
  });

  describe('verifyPartner', () => {
    it('approves: saves the status, WHO approved and WHEN', async () => {
      partnersRepo.findOneBy.mockResolvedValue(pendingPartner());

      const result = await service.verifyPartner(admin, 'partner-1', {
        status: VerificationStatus.APPROVED,
      });

      expect(result.verificationStatus).toBe(VerificationStatus.APPROVED);
      expect(result.verifiedBy).toEqual({
        id: 'admin-1',
        name: 'Hamraah Admin',
      });
      expect(result.verifiedAt).toBeInstanceOf(Date);
      expect(result.rejectionReason).toBeNull();
      expect(providersRepo.update).not.toHaveBeenCalled();
    });

    it('rejects: keeps the reason and takes the business riders offline', async () => {
      partnersRepo.findOneBy.mockResolvedValue(pendingPartner());

      const result = await service.verifyPartner(admin, 'partner-1', {
        status: VerificationStatus.REJECTED,
        reason: 'Business registration is expired',
      });

      expect(result.verificationStatus).toBe(VerificationStatus.REJECTED);
      expect(result.rejectionReason).toBe('Business registration is expired');
      expect(providersRepo.update).toHaveBeenCalledWith(
        { partner: { id: 'partner-1' } },
        { isOnline: false },
      );
    });

    it('throws 404 for an unknown partner', async () => {
      partnersRepo.findOneBy.mockResolvedValue(null);
      await expect(
        service.verifyPartner(admin, 'nope', {
          status: VerificationStatus.APPROVED,
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(partnersRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('verifyProvider', () => {
    it('approves a fuel rider whose petrol pump is APPROVED', async () => {
      providersRepo.findOne.mockResolvedValue(
        pendingFuelRider(VerificationStatus.APPROVED),
      );

      const result = await service.verifyProvider(admin, 'provider-1', {
        status: VerificationStatus.APPROVED,
      });

      expect(result.verificationStatus).toBe(VerificationStatus.APPROVED);
      expect(result.verifiedBy?.id).toBe('admin-1');
      expect(providersRepo.save).toHaveBeenCalledTimes(1);
    });

    it('refuses (400) to approve a fuel rider whose pump is still PENDING', async () => {
      providersRepo.findOne.mockResolvedValue(
        pendingFuelRider(VerificationStatus.PENDING),
      );

      await expect(
        service.verifyProvider(admin, 'provider-1', {
          status: VerificationStatus.APPROVED,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(providersRepo.save).not.toHaveBeenCalled();
    });

    it('can still REJECT that rider, and takes them offline', async () => {
      const rider = pendingFuelRider(VerificationStatus.PENDING);
      rider.isOnline = true;
      providersRepo.findOne.mockResolvedValue(rider);

      const result = await service.verifyProvider(admin, 'provider-1', {
        status: VerificationStatus.REJECTED,
        reason: 'CNIC picture is blurred',
      });

      expect(result.verificationStatus).toBe(VerificationStatus.REJECTED);
      expect(result.rejectionReason).toBe('CNIC picture is blurred');
      expect(result.isOnline).toBe(false);
    });

    it('throws 404 for an unknown provider', async () => {
      providersRepo.findOne.mockResolvedValue(null);
      await expect(
        service.verifyProvider(admin, 'nope', {
          status: VerificationStatus.APPROVED,
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('getStats', () => {
    // Fake query builder: every method returns itself, getRawMany gives rows
    const fakeQueryBuilder = (rows: object[]) => ({
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue(rows),
    });

    it('counts users per role, approvals, online and flagged providers, receipts and revenue', async () => {
      usersRepo.createQueryBuilder.mockReturnValue(
        fakeQueryBuilder([
          { role: Role.CUSTOMER, count: '3' },
          { role: Role.PROVIDER, count: '22' },
          { role: Role.ADMIN, count: '1' },
        ]),
      );
      requestsRepo.createQueryBuilder.mockReturnValue(
        fakeQueryBuilder([
          { status: 'MATCH', count: '4' },
          { status: 'MISMATCH', count: '1' },
        ]),
      );
      const revenue = {
        commissionPercent: 10,
        allTime: { paidJobs: 5, platformRevenue: 120 },
        last30Days: { paidJobs: 2, platformRevenue: 50 },
      };
      earningsService.revenue.mockResolvedValue(revenue);
      partnersRepo.countBy.mockResolvedValue(1); // pending partners
      providersRepo.countBy
        .mockResolvedValueOnce(2) // pending providers
        .mockResolvedValueOnce(10) // online providers
        .mockResolvedValueOnce(1); // flagged providers

      await expect(service.getStats()).resolves.toEqual({
        usersByRole: { CUSTOMER: 3, PROVIDER: 22, PARTNER: 0, ADMIN: 1 },
        totalUsers: 26,
        pendingApprovals: { partners: 1, providers: 2, total: 3 },
        providersOnline: 10,
        flaggedProviders: 1,
        // UNREADABLE is listed with 0 even though no row came back
        fuelReceipts: { MATCH: 4, MISMATCH: 1, UNREADABLE: 0 },
        revenue,
      });
    });
  });
});
