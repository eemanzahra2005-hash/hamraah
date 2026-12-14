// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 4 unit tests for the pricing: the pure maths (price-calculator.ts) and
// the strategy as Nest provides it through the PRICING_STRATEGY token, with
// SettingsService replaced by a mock (no database).
import { Test } from '@nestjs/testing';
import { FuelType, ServiceCode } from '../common/enums';
import { SettingsService } from '../settings/settings.service';
import {
  isNightHour,
  pakistanHour,
  priceFromRates,
  PricingRates,
  sumLines,
  withDeliveredLitres,
} from './price-calculator';
import { PRICING_STRATEGY } from './pricing.constants';
import { PriceInput, PricingStrategy } from './pricing-strategy.interface';
import { StandardPricingStrategy } from './standard-pricing.strategy';

// The values from data/settings.json
const rates: PricingRates = {
  fuelPricePerLitre: {
    [FuelType.PETROL]: 265.45,
    [FuelType.HIGH_OCTANE]: 305,
    [FuelType.DIESEL]: 272,
  },
  deliveryFeePerKm: 30,
  nightSurchargePercent: 20,
  nightStartHour: 22,
  nightEndHour: 6,
};

// The services from data/service-types.json
const FUEL = {
  code: ServiceCode.FUEL,
  name: 'Fuel Delivery',
  baseFee: 250,
  perKmRate: 30,
};
const TYRE = {
  code: ServiceCode.TYRE,
  name: 'Tyre & Puncture Repair',
  baseFee: 500,
  perKmRate: 30,
};
const TOWING = {
  code: ServiceCode.TOWING,
  name: 'Towing',
  baseFee: 3500,
  perKmRate: 150,
};

// 09:00 UTC = 14:00 in Pakistan (day); 18:30 UTC = 23:30 in Pakistan (night)
const DAY = new Date('2026-12-15T09:00:00Z');
const NIGHT = new Date('2026-12-15T18:30:00Z');

const fuelInput = (extra: Partial<PriceInput> = {}): PriceInput => ({
  service: FUEL,
  distanceKm: 1.72,
  litres: 3,
  fuelType: FuelType.PETROL,
  at: DAY,
  ...extra,
});
const codes = (input: PriceInput) =>
  priceFromRates(input, rates).breakdown.map((line) => line.code);

describe('Pricing', () => {
  describe('priceFromRates', () => {
    it('TYRE by day: base fee + distance x perKmRate', () => {
      const quote = priceFromRates(
        { service: TYRE, distanceKm: 2, at: DAY },
        rates,
      );
      expect(quote.breakdown.map((l) => [l.code, l.amount])).toEqual([
        ['BASE_FEE', 500],
        ['DISTANCE', 60],
      ]);
      expect(quote.total).toBe(560);
    });

    it('FUEL by day: base + distance + delivery fee per km + litres x petrol price', () => {
      const quote = priceFromRates(fuelInput(), rates);
      expect(quote.breakdown.map((l) => [l.code, l.amount])).toEqual([
        ['BASE_FEE', 250],
        ['DISTANCE', 51.6], // 1.72 km x 30
        ['FUEL_DELIVERY', 51.6], // 1.72 km x DELIVERY_FEE_PER_KM 30
        ['FUEL', 796.35], // 3 L x 265.45
      ]);
      expect(quote.total).toBe(1149.55);
    });

    it('uses the price of the fuel type (diesel)', () => {
      const quote = priceFromRates(
        fuelInput({ litres: 2, fuelType: FuelType.DIESEL }),
        rates,
      );
      const fuel = quote.breakdown.find((l) => l.code === 'FUEL');
      expect(fuel).toMatchObject({ quantity: 2, unitPrice: 272, amount: 544 });
    });

    it('adds the night surcharge on the service part only, not on the fuel', () => {
      const quote = priceFromRates(fuelInput({ at: NIGHT }), rates);
      const night = quote.breakdown.find((l) => l.code === 'NIGHT_SURCHARGE');
      // 20% of (250 + 51.6 + 51.6) = 70.64; the 796.35 of fuel is not included
      expect(night?.amount).toBe(70.64);
      expect(quote.total).toBe(1220.19);
    });

    it('has no night surcharge by day', () => {
      expect(codes(fuelInput())).not.toContain('NIGHT_SURCHARGE');
    });

    it('charges the night surcharge from 22:00 and stops at 06:00 (Pakistan time)', () => {
      const at = (utc: string) => fuelInput({ at: new Date(utc) });
      expect(codes(at('2026-12-15T16:59:00Z'))).not.toContain(
        'NIGHT_SURCHARGE',
      ); // 21:59
      expect(codes(at('2026-12-15T17:00:00Z'))).toContain('NIGHT_SURCHARGE'); // 22:00
      expect(codes(at('2026-12-15T00:59:00Z'))).toContain('NIGHT_SURCHARGE'); // 05:59
      expect(codes(at('2026-12-15T01:00:00Z'))).not.toContain(
        'NIGHT_SURCHARGE',
      ); // 06:00
    });

    it('TOWING adds the towed distance at the same per-km rate', () => {
      const quote = priceFromRates(
        { service: TOWING, distanceKm: 3, towDistanceKm: 5.5, at: DAY },
        rates,
      );
      expect(quote.breakdown.map((l) => [l.code, l.amount])).toEqual([
        ['BASE_FEE', 3500],
        ['DISTANCE', 450],
        ['TOWING_DISTANCE', 825],
      ]);
      expect(quote.total).toBe(4775);
    });

    it('only FUEL has the delivery fee and fuel lines', () => {
      expect(codes({ service: TYRE, distanceKm: 5, at: DAY })).toEqual([
        'BASE_FEE',
        'DISTANCE',
      ]);
    });

    it('the total is always the sum of the lines', () => {
      for (const input of [
        fuelInput(),
        fuelInput({ at: NIGHT }),
        fuelInput({ distanceKm: 7.31 }),
      ]) {
        const quote = priceFromRates(input, rates);
        expect(quote.total).toBe(sumLines(quote.breakdown));
      }
    });

    it('refuses a FUEL price without litres (a bug, not a user error)', () => {
      expect(() =>
        priceFromRates(fuelInput({ litres: undefined }), rates),
      ).toThrow('A FUEL price needs litres and fuelType');
    });
  });

  describe('night hours', () => {
    it('converts UTC to the hour in Pakistan (UTC+5)', () => {
      expect(pakistanHour(new Date('2026-12-15T18:30:00Z'))).toBe(23);
      expect(pakistanHour(new Date('2026-12-15T19:00:00Z'))).toBe(0);
      expect(pakistanHour(new Date('2026-12-15T09:00:00Z'))).toBe(14);
    });

    it('handles a window that wraps around midnight (22 -> 6)', () => {
      expect([21, 22, 23, 0, 5, 6].map((h) => isNightHour(h, 22, 6))).toEqual([
        false,
        true,
        true,
        true,
        true,
        false,
      ]);
    });

    it('handles a window inside one day (1 -> 5), and no window (0 -> 0)', () => {
      expect(isNightHour(2, 1, 5)).toBe(true);
      expect(isNightHour(5, 1, 5)).toBe(false);
      expect(isNightHour(3, 0, 0)).toBe(false);
    });
  });

  describe('withDeliveredLitres', () => {
    it('re-prices only the fuel line, at the quoted price per litre', () => {
      const quote = priceFromRates(fuelInput(), rates); // 3 L, 1149.55
      const final = withDeliveredLitres(quote, 2.5);

      const fuel = final.breakdown.find((l) => l.code === 'FUEL');
      expect(fuel).toMatchObject({
        quantity: 2.5,
        unitPrice: 265.45,
        amount: 663.63,
      });
      expect(fuel?.label).toContain('2.5 L petrol');
      expect(final.total).toBe(1016.83); // 1149.55 - 796.35 + 663.63
      // the other lines did not change
      expect(final.breakdown.filter((l) => l.code !== 'FUEL')).toEqual(
        quote.breakdown.filter((l) => l.code !== 'FUEL'),
      );
    });
  });

  describe('StandardPricingStrategy (through the PRICING_STRATEGY token)', () => {
    let pricing: PricingStrategy;
    const settingsService = { getNumbers: jest.fn() };
    // What SettingsService.getNumbers() returns for data/settings.json
    const SETTINGS = {
      FUEL_PRICE_PETROL: 265.45,
      FUEL_PRICE_HIGH_OCTANE: 305,
      FUEL_PRICE_DIESEL: 272,
      DELIVERY_FEE_PER_KM: 30,
      NIGHT_SURCHARGE_PERCENT: 20,
      NIGHT_START_HOUR: 22,
      NIGHT_END_HOUR: 6,
    };

    beforeEach(async () => {
      settingsService.getNumbers.mockReset().mockResolvedValue(SETTINGS);
      // The same custom provider as in PricingModule
      const moduleRef = await Test.createTestingModule({
        providers: [
          { provide: PRICING_STRATEGY, useClass: StandardPricingStrategy },
          { provide: SettingsService, useValue: settingsService },
        ],
      }).compile();
      pricing = moduleRef.get<PricingStrategy>(PRICING_STRATEGY);
    });

    it('is a StandardPricingStrategy behind the token', () => {
      expect(pricing).toBeInstanceOf(StandardPricingStrategy);
    });

    it('reads all the settings in one call and prices the job', async () => {
      const quote = await pricing.calculate(fuelInput());
      expect(settingsService.getNumbers).toHaveBeenCalledTimes(1);
      expect(quote.total).toBe(1149.55);
    });

    it('uses the new fuel price as soon as the admin changes the setting', async () => {
      settingsService.getNumbers.mockResolvedValueOnce({
        ...SETTINGS,
        FUEL_PRICE_PETROL: 270,
      });
      const quote = await pricing.calculate(fuelInput());
      expect(quote.breakdown.find((l) => l.code === 'FUEL')?.amount).toBe(810); // 3 x 270
    });
  });
});
