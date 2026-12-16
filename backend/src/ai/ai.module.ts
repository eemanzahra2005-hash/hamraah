// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiController } from './ai.controller';
import { AI_PROVIDER } from './ai.constants';
import { GeminiIntentProvider } from './gemini-intent.provider';
import type { IntentProvider } from './intent-provider.interface';
import { RuleBasedIntentProvider } from './rule-based-intent.provider';

// Gemini only when a key is configured; otherwise the offline rules
export function chooseIntentProvider(
  apiKey: string | undefined,
  gemini: GeminiIntentProvider,
  rules: RuleBasedIntentProvider,
): IntentProvider {
  return apiKey?.trim() ? gemini : rules;
}

// Day 6: a FACTORY provider (like ROUTING_SERVICE on Day 4). Nest creates
// the classes in "inject" first and passes them to useFactory; what it
// returns becomes the value of the AI_PROVIDER token.
@Module({
  controllers: [AiController],
  providers: [
    RuleBasedIntentProvider,
    GeminiIntentProvider, // gets RuleBasedIntentProvider injected as its fallback
    {
      provide: AI_PROVIDER,
      inject: [ConfigService, GeminiIntentProvider, RuleBasedIntentProvider],
      useFactory: (
        config: ConfigService,
        gemini: GeminiIntentProvider,
        rules: RuleBasedIntentProvider,
      ): IntentProvider => {
        const provider = chooseIntentProvider(
          config.get<string>('GEMINI_API_KEY'),
          gemini,
          rules,
        );
        Logger.log(
          provider === gemini
            ? 'Voice intent: Google Gemini (keyword rules if it fails)'
            : 'Voice intent: offline keyword rules (no GEMINI_API_KEY)',
          'AiModule',
        );
        return provider;
      },
    },
  ],
})
export class AiModule {}
