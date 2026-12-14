// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PaymentMethod } from '../../common/enums';
import { DECLINED_TEST_CARD } from './payment-gateway.constants';
import {
  ChargeRequest,
  ChargeResult,
  PaymentGateway,
} from './payment-gateway.interface';

// "4242 4242 4242 4242" -> "4242424242424242"
export const digitsOnly = (value: string) => value.replace(/\D/g, '');

// Day 5: a pretend card / JazzCash / Easypaisa company for the demo.
// Every charge succeeds with a random reference, except the test card
// 4000 0000 0000 0002, which is declined. No money moves and no card
// number is logged or saved; only the last 4 digits appear in the label.
@Injectable()
export class SimulatedGateway implements PaymentGateway {
  private readonly logger = new Logger(SimulatedGateway.name);

  charge(request: ChargeRequest): Promise<ChargeResult> {
    // "SIM-CARD-9F2C61A0B3": looks like a real gateway transaction id
    const reference = `SIM-${request.method}-${randomBytes(5).toString('hex').toUpperCase()}`;

    if (request.method === PaymentMethod.CARD) {
      const card = digitsOnly(request.cardNumber ?? '');
      if (card === DECLINED_TEST_CARD) {
        this.logger.warn(`Declined test card for ${request.description}`);
        return Promise.resolve({
          success: false,
          reference,
          reason: 'Card declined by the bank (test card 4000 0000 0000 0002)',
        });
      }
      return Promise.resolve({
        success: true,
        reference,
        label: `Card ending ${card.slice(-4)}`,
      });
    }

    // JazzCash / Easypaisa: the mobile account, partly hidden (0300*****67)
    const mobile = request.mobileNumber ?? '';
    return Promise.resolve({
      success: true,
      reference,
      label: `${request.method} ${mobile.slice(0, 4)}*****${mobile.slice(-2)}`,
    });
  }
}
