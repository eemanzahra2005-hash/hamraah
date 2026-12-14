// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5 tests: the pretend payment gateway behind the PAYMENT_GATEWAY token.
import { PaymentMethod } from '../../common/enums';
import { SimulatedGateway } from './simulated.gateway';

describe('SimulatedGateway', () => {
  const gateway = new SimulatedGateway();
  const base = { amount: 796.35, description: 'Fuel for request 1B9D6BCD' };

  it('accepts a normal card and only shows its last 4 digits', async () => {
    const result = await gateway.charge({
      ...base,
      method: PaymentMethod.CARD,
      cardNumber: '4242 4242 4242 4242',
    });
    expect(result).toMatchObject({ success: true, label: 'Card ending 4242' });
    expect(result.reference).toMatch(/^SIM-CARD-[0-9A-F]{10}$/);
  });

  it('declines the test card 4000 0000 0000 0002 (spaces or not)', async () => {
    for (const cardNumber of ['4000 0000 0000 0002', '4000000000000002']) {
      const result = await gateway.charge({
        ...base,
        method: PaymentMethod.CARD,
        cardNumber,
      });
      expect(result.success).toBe(false);
      if (!result.success) expect(result.reason).toContain('declined');
    }
  });

  it('JazzCash / Easypaisa succeed and hide the middle of the number', async () => {
    const result = await gateway.charge({
      ...base,
      method: PaymentMethod.JAZZCASH,
      mobileNumber: '03001234567',
    });
    expect(result).toMatchObject({
      success: true,
      label: 'JAZZCASH 0300*****67',
    });
  });
});
