// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable } from '@nestjs/common';
import { FuelType, SettingKey } from '../common/enums';
import { SettingsService } from '../settings/settings.service';
import {
  priceFromRates,
  PricingRates,
  withDeliveredLitres,
} from './price-calculator';
import {
  PriceInput,
  PriceQuote,
  PricingStrategy,
} from './pricing-strategy.interface';

// Which setting holds the price per litre of each fuel type
export const FUEL_PRICE_SETTING: Record<FuelType, SettingKey> = {
  [FuelType.PETROL]: SettingKey.FUEL_PRICE_PETROL,
  [FuelType.HIGH_OCTANE]: SettingKey.FUEL_PRICE_HIGH_OCTANE,
  [FuelType.DIESEL]: SettingKey.FUEL_PRICE_DIESEL,
};

// The normal Hamraah prices. Provided in PricingModule with
//   { provide: PRICING_STRATEGY, useClass: StandardPricingStrategy }
// and injected anywhere with @Inject(PRICING_STRATEGY).
// "implements PricingStrategy" makes TypeScript check that the class has
// every method of the interface.
@Injectable()
export class StandardPricingStrategy implements PricingStrategy {
  constructor(private readonly settingsService: SettingsService) {}

  async calculate(input: PriceInput): Promise<PriceQuote> {
    const rates = await this.loadRates();
    return priceFromRates(input, rates);
  }

  withDeliveredLitres(quote: PriceQuote, litresDelivered: number) {
    return withDeliveredLitres(quote, litresDelivered);
  }

  // All the numbers in ONE query, so an admin can change a fuel price in
  // the settings table and the next quote uses it, without a restart.
  async loadRates(): Promise<PricingRates> {
    const s = await this.settingsService.getNumbers([
      SettingKey.FUEL_PRICE_PETROL,
      SettingKey.FUEL_PRICE_HIGH_OCTANE,
      SettingKey.FUEL_PRICE_DIESEL,
      SettingKey.DELIVERY_FEE_PER_KM,
      SettingKey.NIGHT_SURCHARGE_PERCENT,
      SettingKey.NIGHT_START_HOUR,
      SettingKey.NIGHT_END_HOUR,
    ]);
    return {
      fuelPricePerLitre: {
        [FuelType.PETROL]: s.FUEL_PRICE_PETROL,
        [FuelType.HIGH_OCTANE]: s.FUEL_PRICE_HIGH_OCTANE,
        [FuelType.DIESEL]: s.FUEL_PRICE_DIESEL,
      },
      deliveryFeePerKm: s.DELIVERY_FEE_PER_KM,
      nightSurchargePercent: s.NIGHT_SURCHARGE_PERCENT,
      nightStartHour: s.NIGHT_START_HOUR,
      nightEndHour: s.NIGHT_END_HOUR,
    };
  }
}
