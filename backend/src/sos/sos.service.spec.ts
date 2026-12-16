// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 6: SosService with mocked repositories (no database). Checks who is
// told, when the tracking link is given, and the resolve rules.
import { ConflictException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { RequestStatus, Role, SosStatus } from '../common/enums';
import { SosService } from './sos.service';

const customer: AuthUser = {
  id: 'u1',
  name: 'Ayesha Khan',
  email: 'ayesha@hamraah.pk',
  role: Role.CUSTOMER,
};
const admin: AuthUser = {
  id: 'a1',
  name: 'Hamraah Admin',
  email: 'admin@hamraah.pk',
  role: Role.ADMIN,
};
const API = 'http://localhost:4000/api';
const blueArea = { lat: 33.7108, lng: 73.0612 };

// What the request query finds (null = no request)
function setup(found: Record<string, unknown> | null = null) {
  // The QueryBuilder chain: every method returns the builder, getOne() the row
  const qb = {
    addSelect: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getOne: jest.fn().mockResolvedValue(found),
  };
  let saved: Record<string, unknown> = {};
  const sosRepo = {
    create: jest.fn((values: object) => values),
    save: jest.fn((values: object) => {
      saved = {
        id: 's1',
        status: SosStatus.OPEN,
        createdAt: new Date('2026-12-15T10:00:00Z'),
        resolvedAt: null,
        resolvedBy: null,
        resolutionNote: null,
        user: { id: 'u1', name: 'Ayesha Khan', phone: '03214567890' },
        ...values,
      };
      return Promise.resolve(saved);
    }),
    findOneOrFail: jest.fn(() => Promise.resolve(saved)),
    update: jest.fn(),
    existsBy: jest.fn(),
  };
  const contacts = {
    findMine: jest
      .fn()
      .mockResolvedValue([
        { id: 'c1', name: 'Bilal', phone: '03001112233', relation: 'BROTHER' },
      ]),
  };
  const live = { sosRaised: jest.fn(), sosResolved: jest.fn() };
  const service = new SosService(
    sosRepo as never,
    { createQueryBuilder: () => qb } as never,
    contacts as never,
    live as never,
  );
  return { service, qb, sosRepo, live, saved: () => saved };
}

describe('SosService', () => {
  describe('raise', () => {
    it('without an active request: saved, admins told, no tracking link, a text per contact', async () => {
      const { service, qb, live, saved } = setup(null);

      const result = await service.raise(
        customer,
        { ...blueArea, message: '' },
        API,
      );

      // it looked for the customer's ACTIVE request
      expect(qb.andWhere).toHaveBeenCalledWith(
        'request.status IN (:...active)',
        expect.objectContaining({ active: expect.any(Array) }),
      );
      expect(saved()).toMatchObject({
        userId: 'u1',
        requestId: null,
        message: null,
      });
      expect(result.sos).toMatchObject({ id: 's1', status: SosStatus.OPEN });
      expect(result.mapsUrl).toContain('query=33.7108,73.0612');
      expect(result.shareUrl).toBeNull();
      expect(result.notified).toEqual({ admins: true, partner: false });
      expect(live.sosRaised).toHaveBeenCalledWith(result.sos, null);
      expect(result.emergencyNumbers).toHaveLength(3);
      expect(result.contactMessages).toHaveLength(1);
      expect(result.contactMessages[0].text).toContain(result.mapsUrl);
    });

    it('during a job: the partner is told and the tracking link is shared', async () => {
      const { service, live, saved } = setup({
        id: 'r1',
        status: RequestStatus.ON_THE_WAY,
        shareToken: 'tok123',
        partner: { id: 'p1', owner: { id: 'owner1' } },
      });

      const result = await service.raise(
        customer,
        { ...blueArea, message: 'The rider is rude and drunk' },
        API,
      );

      expect(saved()).toMatchObject({
        requestId: 'r1',
        message: 'The rider is rude and drunk',
      });
      expect(result.shareUrl).toBe(`${API}/track/tok123`);
      expect(result.notified.partner).toBe(true);
      expect(live.sosRaised).toHaveBeenCalledWith(result.sos, 'owner1');
      expect(result.contactMessages[0].text).toContain(`${API}/track/tok123`);
    });

    it('a FINISHED request named by id is linked, but gives no link and no partner', async () => {
      const { service, live } = setup({
        id: 'r9',
        status: RequestStatus.COMPLETED,
        shareToken: 'old',
        partner: { id: 'p1', owner: { id: 'owner1' } },
      });

      const result = await service.raise(
        customer,
        { ...blueArea, requestId: 'r9' },
        API,
      );

      expect(result.sos.requestId).toBe('r9');
      expect(result.shareUrl).toBeNull();
      expect(live.sosRaised).toHaveBeenCalledWith(result.sos, null);
    });

    it("someone else's request (not found for this customer) gives 404 and saves nothing", async () => {
      const { service, sosRepo, qb } = setup(null);
      await expect(
        service.raise(customer, { ...blueArea, requestId: 'not-mine' }, API),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(qb.where).toHaveBeenCalledWith('request.customerId = :userId', {
        userId: 'u1',
      });
      expect(sosRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('resolve', () => {
    it('updates only an OPEN alert, then tells the customer', async () => {
      const { service, sosRepo, live } = setup();
      sosRepo.update.mockResolvedValue({ affected: 1 });
      sosRepo.findOneOrFail.mockResolvedValue({
        id: 's1',
        status: SosStatus.RESOLVED,
        lat: 33.7,
        lng: 73.06,
        message: null,
        requestId: null,
        createdAt: new Date(),
        resolvedAt: new Date(),
        resolutionNote: 'Called her, all fine',
        user: { id: 'u1', name: 'Ayesha Khan', phone: '03214567890' },
        resolvedBy: { id: 'a1', name: 'Hamraah Admin' },
      });

      const sos = await service.resolve(admin, 's1', {
        note: 'Called her, all fine',
      });

      expect(sosRepo.update).toHaveBeenCalledWith(
        { id: 's1', status: SosStatus.OPEN },
        expect.objectContaining({
          status: SosStatus.RESOLVED,
          resolvedById: 'a1',
          resolutionNote: 'Called her, all fine',
        }),
      );
      expect(sos.resolvedBy).toEqual({ id: 'a1', name: 'Hamraah Admin' });
      expect(live.sosResolved).toHaveBeenCalledWith(sos);
    });

    it('409 when it was already resolved, 404 when it does not exist', async () => {
      const { service, sosRepo, live } = setup();
      sosRepo.update.mockResolvedValue({ affected: 0 });

      sosRepo.existsBy.mockResolvedValue(true);
      await expect(service.resolve(admin, 's1', {})).rejects.toBeInstanceOf(
        ConflictException,
      );
      sosRepo.existsBy.mockResolvedValue(false);
      await expect(service.resolve(admin, 'nope', {})).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(live.sosResolved).not.toHaveBeenCalled();
    });
  });
});
