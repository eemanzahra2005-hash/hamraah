// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module';
import { PRICING_STRATEGY } from './pricing.constants';
import { StandardPricingStrategy } from './standard-pricing.strategy';

// Day 4: a custom provider with an injection token.
// "Whoever asks for PRICING_STRATEGY gets a StandardPricingStrategy."
// Only the token is exported, so other modules depend on the interface,
// never on the concrete class (dependency inversion).
@Module({
  imports: [SettingsModule], // SettingsService: fuel prices and night hours
  providers: [{ provide: PRICING_STRATEGY, useClass: StandardPricingStrategy }],
  exports: [PRICING_STRATEGY],
})
export class PricingModule {}
