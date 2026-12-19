// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5: draws the invoice PDF with pdfkit. Kept apart from the service
// (no database here): it takes plain data and returns the PDF bytes.
import PDFDocument from 'pdfkit';
import { formatPkr } from '../common/money';
import { PKT_UTC_OFFSET_HOURS } from '../pricing/pricing.constants';

export interface InvoiceLine {
  label: string;
  amount: number;
}

export interface InvoicePayment {
  type: string; // FUEL_PREPAY / SERVICE
  method: string;
  status: string;
  amount: number;
  refundedAmount: number;
  reference: string | null;
  paidAt: Date | null;
}

export interface InvoiceData {
  invoiceNumber: string;
  issuedAt: Date;
  requestId: string;
  service: string; // "Fuel Delivery"
  address: string;
  completedAt: Date;
  // Day 11: phone and email are null on the PARTNER's copy (privacy)
  customer: { name: string; phone: string | null; email: string | null };
  vehicle: { description: string; plateNumber: string };
  provider: { name: string; phone: string; vehicleType: string };
  partner: { businessName: string; area: string; address: string } | null;
  lines: InvoiceLine[];
  total: number;
  payments: InvoicePayment[];
  paid: number;
  refunded: number;
  amountDue: number;
}

// HMR-<date it was completed, in Pakistan>-<first 8 characters of the id>
// e.g. HMR-20261215-1B9D6BCD. The same request always gets the same number,
// so downloading it twice does not create two different invoices.
export function invoiceNumber(requestId: string, completedAt: Date): string {
  const pkt = new Date(
    completedAt.getTime() + PKT_UTC_OFFSET_HOURS * 60 * 60 * 1000,
  );
  const yyyymmdd =
    `${pkt.getUTCFullYear()}` +
    `${pkt.getUTCMonth() + 1}`.padStart(2, '0') +
    `${pkt.getUTCDate()}`.padStart(2, '0');
  return `HMR-${yyyymmdd}-${requestId.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

// "15 Dec 2026, 14:05 PKT" (Intl with the Asia/Karachi time zone, so the
// server's own time zone never changes what the customer reads)
export function formatPkt(date: Date | null, withZone = true): string {
  if (!date) return '-';
  const text = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Karachi',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  return withZone ? `${text} PKT` : text;
}

// The built-in PDF fonts (Helvetica) only know Latin characters. Anything
// else (an Urdu name, an emoji) would print as garbage, so it becomes "?".
export const pdfSafe = (text: string | null | undefined) =>
  (text ?? '').replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');

const PAYMENT_TYPE: Record<string, string> = {
  FUEL_PREPAY: 'Fuel',
  SERVICE: 'Service',
};

const GREEN = '#0f766e';
const GREY = '#6b7280';
const LEFT = 50;
const RIGHT = 545; // A4 is 595 points wide; 50 points margin on each side
const WIDTH = RIGHT - LEFT;

export function renderInvoicePdf(data: InvoiceData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 50,
      info: {
        Title: `Hamraah invoice ${data.invoiceNumber}`,
        Author: 'Hamraah',
        Subject: `${data.service} - request ${data.requestId}`,
      },
    });
    // pdfkit is a stream: collect the pieces, join them at the end
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // ---------- Header ----------
    doc.rect(0, 0, 595, 90).fill(GREEN);
    doc
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .fontSize(26)
      .text('HAMRAAH', LEFT, 28);
    doc
      .font('Helvetica')
      .fontSize(10)
      .text('Roadside help in Islamabad and Rawalpindi', LEFT, 58);
    doc
      .font('Helvetica-Bold')
      .fontSize(18)
      .text('INVOICE', LEFT, 28, { width: WIDTH, align: 'right' });
    doc
      .font('Helvetica')
      .fontSize(10)
      .text(data.invoiceNumber, LEFT, 52, { width: WIDTH, align: 'right' })
      .text(`Issued ${formatPkt(data.issuedAt)}`, LEFT, 66, {
        width: WIDTH,
        align: 'right',
      });

    // ---------- Who and what (two columns) ----------
    doc.fillColor('#111827');
    const half = WIDTH / 2 - 10;
    const block = (title: string, lines: string[], x: number, y: number) => {
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor(GREY)
        .text(title.toUpperCase(), x, y, { width: half });
      doc.font('Helvetica').fontSize(10).fillColor('#111827');
      for (const line of lines) doc.text(pdfSafe(line), { width: half });
      return doc.y;
    };

    let y = 110;
    const leftEnd = block(
      'Billed to',
      [data.customer.name, data.customer.phone, data.customer.email].filter(
        (line): line is string => Boolean(line),
      ),
      LEFT,
      y,
    );
    const rightEnd = block(
      'Service',
      [
        data.service,
        `Completed ${formatPkt(data.completedAt)}`,
        `Request ${data.requestId}`,
      ],
      LEFT + half + 20,
      y,
    );
    y = Math.max(leftEnd, rightEnd) + 12;

    const leftEnd2 = block(
      'Vehicle',
      [data.vehicle.description, `Plate ${data.vehicle.plateNumber}`],
      LEFT,
      y,
    );
    const rightEnd2 = block(
      'Provider',
      [
        data.provider.name,
        data.provider.phone,
        `Vehicle: ${data.provider.vehicleType}`,
      ],
      LEFT + half + 20,
      y,
    );
    y = Math.max(leftEnd2, rightEnd2) + 12;

    const leftEnd3 = block('Location', [data.address], LEFT, y);
    const rightEnd3 = block(
      'Partner pump / workshop',
      data.partner
        ? [
            data.partner.businessName,
            `${data.partner.area}`,
            data.partner.address,
          ]
        : ['Independent provider'],
      LEFT + half + 20,
      y,
    );
    y = Math.max(leftEnd3, rightEnd3) + 20;

    // ---------- Price breakdown ----------
    const sectionTitle = (title: string) => {
      doc
        .font('Helvetica-Bold')
        .fontSize(12)
        .fillColor(GREEN)
        .text(title, LEFT, y);
      y = doc.y + 4;
      doc.moveTo(LEFT, y).lineTo(RIGHT, y).strokeColor('#d1d5db').stroke();
      y += 6;
    };
    const row = (
      cells: { text: string; x: number; w: number }[],
      bold = false,
    ) => {
      if (y > 760) {
        doc.addPage();
        y = 50;
      }
      doc
        .font(bold ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(10)
        .fillColor('#111827');
      let bottom = y;
      for (const cell of cells) {
        doc.text(pdfSafe(cell.text), cell.x, y, {
          width: cell.w,
          align: cell.x + cell.w >= RIGHT ? 'right' : 'left',
        });
        bottom = Math.max(bottom, doc.y);
      }
      y = bottom + 4;
    };

    sectionTitle('Price breakdown');
    for (const line of data.lines) {
      row([
        { text: line.label, x: LEFT, w: 360 },
        { text: formatPkr(line.amount), x: LEFT + 360, w: WIDTH - 360 },
      ]);
    }
    doc
      .moveTo(LEFT + 300, y)
      .lineTo(RIGHT, y)
      .strokeColor('#d1d5db')
      .stroke();
    y += 6;
    row(
      [
        { text: 'Total', x: LEFT, w: 360 },
        { text: formatPkr(data.total), x: LEFT + 360, w: WIDTH - 360 },
      ],
      true,
    );
    y += 14;

    // ---------- Payments ----------
    sectionTitle('Payments (times in PKT)');
    const cols = [
      { title: 'For', x: LEFT, w: 45 },
      { title: 'Method', x: LEFT + 45, w: 65 },
      { title: 'Status', x: LEFT + 110, w: 65 },
      { title: 'Reference', x: LEFT + 175, w: 125 },
      { title: 'Date', x: LEFT + 300, w: 110 },
      { title: 'Amount', x: LEFT + 410, w: WIDTH - 410 },
    ];
    row(
      cols.map((c) => ({ text: c.title, x: c.x, w: c.w })),
      true,
    );
    if (data.payments.length === 0) {
      row([{ text: 'No payments yet.', x: LEFT, w: WIDTH }]);
    }
    for (const p of data.payments) {
      const cells = [
        PAYMENT_TYPE[p.type] ?? p.type,
        p.method,
        p.status,
        p.reference ?? '-',
        formatPkt(p.paidAt, false),
        formatPkr(p.amount),
      ];
      row(cols.map((c, i) => ({ text: cells[i], x: c.x, w: c.w })));
      // A refund (cancelled, or fewer litres delivered) on its own line
      if (p.refundedAmount > 0) {
        row([
          {
            text: 'Refunded to the Hamraah wallet',
            x: cols[2].x,
            w: cols[5].x - cols[2].x,
          },
          {
            text: `-${formatPkr(p.refundedAmount)}`,
            x: cols[5].x,
            w: cols[5].w,
          },
        ]);
      }
    }
    y += 10;

    // ---------- Totals ----------
    const totals: [string, number][] = [
      ['Paid', data.paid],
      ['Refunded to wallet', data.refunded],
      ['Balance due', data.amountDue],
    ];
    for (const [label, amount] of totals) {
      row(
        [
          { text: label, x: LEFT + 250, w: 160 },
          { text: formatPkr(amount), x: LEFT + 410, w: WIDTH - 410 },
        ],
        label === 'Balance due',
      );
    }

    // ---------- Footer (right after the totals, never past the margin) ----------
    if (y > 740) {
      doc.addPage();
      y = 50;
    }
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor(GREY)
      .text(
        'Fuel is charged at the regulated pump price. Prices are in Pakistani rupees (PKR). ' +
          'This invoice was generated by Hamraah and is valid without a signature.',
        LEFT,
        y + 24,
        { width: WIDTH, align: 'center' },
      );

    doc.end();
  });
}
