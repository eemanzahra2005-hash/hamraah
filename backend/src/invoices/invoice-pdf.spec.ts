// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5 tests: invoice number and the PDF itself (made with pdfkit).
import {
  formatPkt,
  InvoiceData,
  invoiceNumber,
  pdfSafe,
  renderInvoicePdf,
} from './invoice-pdf';

const REQUEST_ID = '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed';

describe('invoiceNumber', () => {
  it('is HMR-<Pakistan date>-<first 8 characters of the id>', () => {
    // 14 Dec 2026 21:30 UTC is already 15 Dec in Pakistan (UTC+5)
    expect(invoiceNumber(REQUEST_ID, new Date('2026-12-14T21:30:00Z'))).toBe(
      'HMR-20261215-1B9D6BCD',
    );
    expect(invoiceNumber(REQUEST_ID, new Date('2026-01-05T06:00:00Z'))).toBe(
      'HMR-20260105-1B9D6BCD',
    );
  });
});

describe('formatPkt / pdfSafe', () => {
  it('shows the time in Pakistan', () => {
    expect(formatPkt(new Date('2026-12-15T09:32:00Z'))).toBe(
      '15 Dec 2026, 14:32 PKT',
    );
    expect(formatPkt(null)).toBe('-');
  });

  it('replaces characters the built-in PDF font cannot draw', () => {
    expect(pdfSafe('Ayesha Khan')).toBe('Ayesha Khan');
    expect(pdfSafe('عائشہ')).toBe('?????');
  });
});

describe('renderInvoicePdf', () => {
  const data: InvoiceData = {
    invoiceNumber: 'HMR-20261215-1B9D6BCD',
    issuedAt: new Date('2026-12-15T10:00:00Z'),
    requestId: REQUEST_ID,
    service: 'Fuel Delivery',
    address: 'Jinnah Avenue, Blue Area, Islamabad',
    completedAt: new Date('2026-12-15T09:32:00Z'),
    customer: {
      name: 'Ayesha Khan',
      phone: '03214567890',
      email: 'ayesha@hamraah.pk',
    },
    vehicle: {
      description: 'Suzuki Alto (White, PETROL)',
      plateNumber: 'ICT-AQB-482',
    },
    provider: {
      name: 'Usman Ghani',
      phone: '03106660001',
      vehicleType: 'BIKE',
    },
    partner: {
      businessName: 'PSO Blue Area Service Station',
      area: 'Blue Area',
      address: 'Jinnah Avenue',
    },
    lines: [
      { label: 'Fuel Delivery call-out fee', amount: 250 },
      { label: '3 L Petrol x PKR 265.45/L', amount: 796.35 },
    ],
    total: 1046.35,
    payments: [
      {
        type: 'FUEL_PREPAY',
        method: 'WALLET',
        status: 'PAID',
        amount: 796.35,
        refundedAmount: 0,
        reference: 'WALLET-ABCD1234',
        paidAt: new Date('2026-12-15T09:10:00Z'),
      },
    ],
    paid: 796.35,
    refunded: 0,
    amountDue: 250,
  };

  it('returns a real PDF file (starts with %PDF and ends with %%EOF)', async () => {
    const pdf = await renderInvoicePdf(data);
    expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(pdf.subarray(-6).toString('latin1')).toContain('%%EOF');
    expect(pdf.length).toBeGreaterThan(1000);
  });
});
