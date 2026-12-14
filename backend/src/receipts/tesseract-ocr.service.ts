// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import * as path from 'path';
import { createWorker, OEM, Worker } from 'tesseract.js';
import { OCR_TIMEOUT_MS } from './ocr.constants';
import { OcrService, ReceiptReading } from './ocr-service.interface';
import { parseFuelReceipt } from './receipt-parser';

// The English model ships inside node_modules (@tesseract.js-data/eng), so
// OCR works OFFLINE: nothing is downloaded and no receipt leaves the server.
const LANG_PATH = path.join(
  path.dirname(require.resolve('@tesseract.js-data/eng/package.json')),
  '4.0.0',
);

// Day 5: OCR with tesseract.js (Tesseract compiled to WebAssembly).
// Starting a worker takes about a second, so ONE worker is created on the
// first receipt (lazy) and reused; it is stopped when the app shuts down.
@Injectable()
export class TesseractOcrService implements OcrService, OnModuleDestroy {
  private readonly logger = new Logger(TesseractOcrService.name);
  private worker: Promise<Worker> | null = null;

  async readReceipt(image: Buffer): Promise<ReceiptReading> {
    const worker = await this.getWorker();
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`OCR took longer than ${OCR_TIMEOUT_MS} ms`)),
        OCR_TIMEOUT_MS,
      );
    });
    try {
      const { data } = await Promise.race([worker.recognize(image), timeout]);
      return {
        ...parseFuelReceipt(data.text),
        text: data.text,
        confidence: Math.round(data.confidence),
      };
    } catch (error) {
      // A stuck worker is thrown away; the next receipt starts a fresh one
      await this.stopWorker();
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  async onModuleDestroy() {
    await this.stopWorker();
  }

  private getWorker(): Promise<Worker> {
    if (!this.worker) {
      this.logger.log('Starting the Tesseract OCR worker (English)');
      this.worker = createWorker('eng', OEM.LSTM_ONLY, {
        langPath: LANG_PATH,
        gzip: true,
        cacheMethod: 'none', // read the model from node_modules every start
      }).catch((error: unknown) => {
        this.worker = null; // try again on the next receipt
        throw error;
      });
    }
    return this.worker;
  }

  private async stopWorker() {
    const worker = this.worker;
    this.worker = null;
    if (!worker) return;
    try {
      await (await worker).terminate();
    } catch {
      // already dead: nothing to stop
    }
  }
}
