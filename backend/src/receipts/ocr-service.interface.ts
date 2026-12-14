// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ReceiptValues } from './receipt-parser';

// What any OCR engine must give back for a receipt photo
export interface ReceiptReading extends ReceiptValues {
  text: string; // everything it read
  confidence: number | null; // 0-100
}

export interface OcrService {
  readReceipt(image: Buffer): Promise<ReceiptReading>;
}
