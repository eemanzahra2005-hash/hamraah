// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5 tests: the platform commission and the provider's earning.
import { InternalServerErrorException } from '@nestjs/common';
import {
  dailyEarnings,
  dailyPartnerTotals,
  splitEarning,
  totalEarnings,
} from './commission';

describe('splitEarning (commission)', () => {
  it('takes 10% of the SERVICE part only; the fuel goes to the pump', () => {
    expect(splitEarning(1149.55, 796.35, 10)).toEqual({
      grossAmount: 1149.55,
      fuelAmount: 796.35,
      serviceAmount: 353.2,
      commissionPercent: 10,
      commissionAmount: 35.32,
      providerAmount: 317.88,
    });
  });

  it('a job without fuel: the whole price is the service part', () => {
    const split = splitEarning(548, 0, 10);
    expect(split.serviceAmount).toBe(548);
    expect(split.commissionAmount).toBe(54.8);
    expect(split.providerAmount).toBe(493.2);
  });

  it('commission + provider ALWAYS equals the service part (rounding)', () => {
    for (const gross of [100.01, 333.33, 1031.5, 1576, 99999.99]) {
      for (const percent of [0, 7.5, 10, 12.5, 33.33, 100]) {
        const s = splitEarning(gross, 0, percent);
        expect(
          Math.round(s.commissionAmount * 100) +
            Math.round(s.providerAmount * 100),
        ).toBe(Math.round(s.serviceAmount * 100));
      }
    }
  });

  it('rounds the commission to the nearest paisa', () => {
    // 10% of 623.45 = 62.345 -> 62.35 (provider gets 561.10)
    const split = splitEarning(623.45, 0, 10);
    expect(split.commissionAmount).toBe(62.35);
    expect(split.providerAmount).toBe(561.1);
  });

  it('never lets the fuel be more than the price (service would go negative)', () => {
    const split = splitEarning(500, 800, 10);
    expect(split.fuelAmount).toBe(500);
    expect(split.serviceAmount).toBe(0);
    expect(split.providerAmount).toBe(0);
  });

  it('refuses a broken commission setting (500, not a silent wrong split)', () => {
    for (const percent of [-1, 101, Number.NaN]) {
      expect(() => splitEarning(100, 0, percent)).toThrow(
        InternalServerErrorException,
      );
    }
  });
});

describe('totalEarnings', () => {
  it('adds many earnings in paisa', () => {
    const rows = [
      splitEarning(1149.55, 796.35, 10),
      splitEarning(548, 0, 10),
      splitEarning(0.1, 0, 10),
    ];
    expect(totalEarnings(rows)).toEqual({
      jobs: 3,
      grossAmount: 1697.65,
      fuelAmount: 796.35,
      serviceAmount: 901.3,
      commissionAmount: 90.13,
      providerAmount: 811.17,
    });
  });

  it('is all zeros for no jobs', () => {
    expect(totalEarnings([]).providerAmount).toBe(0);
  });
});

// Day 10: the bars of the provider's earnings chart
describe('dailyEarnings', () => {
  const dates = ['2026-12-16', '2026-12-17', '2026-12-18'];

  it('adds each job to its Pakistan date, in paisa; empty days are 0', () => {
    const days = dailyEarnings(
      [
        { earnedAt: new Date('2026-12-16T10:00:00Z'), providerAmount: 317.88 },
        { earnedAt: new Date('2026-12-16T12:00:00Z'), providerAmount: 0.1 },
        // 19:30 UTC on the 17th = 00:30 on the 18th in Pakistan
        { earnedAt: new Date('2026-12-17T19:30:00Z'), providerAmount: 0.2 },
      ],
      dates,
    );
    expect(days).toEqual([
      { date: '2026-12-16', jobs: 2, netEarnings: 317.98 },
      { date: '2026-12-17', jobs: 0, netEarnings: 0 },
      { date: '2026-12-18', jobs: 1, netEarnings: 0.2 },
    ]);
  });

  it('no jobs: one zero bar per date', () => {
    expect(dailyEarnings([], dates).map((day) => day.jobs)).toEqual([0, 0, 0]);
  });
});

describe('dailyPartnerTotals (Day 11)', () => {
  it("splits each day into fuel, commission and the riders' share", () => {
    const job = {
      fuelAmount: 796.35,
      commissionAmount: 35.32,
      providerAmount: 317.88,
    };
    const days = dailyPartnerTotals(
      [
        { earnedAt: new Date('2026-12-16T10:00:00Z'), ...job },
        { earnedAt: new Date('2026-12-16T11:00:00Z'), ...job },
        // 20:00 UTC on the 16th = 01:00 on the 17th in Pakistan
        { earnedAt: new Date('2026-12-16T20:00:00Z'), ...job },
      ],
      ['2026-12-16', '2026-12-17', '2026-12-18'],
    );
    expect(days).toEqual([
      {
        date: '2026-12-16',
        jobs: 2,
        fuelSales: 1592.7,
        commissionAmount: 70.64,
        providersEarnings: 635.76,
      },
      {
        date: '2026-12-17',
        jobs: 1,
        fuelSales: 796.35,
        commissionAmount: 35.32,
        providersEarnings: 317.88,
      },
      {
        date: '2026-12-18',
        jobs: 0,
        fuelSales: 0,
        commissionAmount: 0,
        providersEarnings: 0,
      },
    ]);
  });
});
