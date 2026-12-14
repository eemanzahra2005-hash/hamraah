// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 5: injection token for the OCR engine (same idea as PAYMENT_GATEWAY).
// FuelReceiptsService asks for "an OcrService", not for Tesseract, so a
// cloud OCR or a fake one in tests can be swapped in at one place.
export const OCR_SERVICE = Symbol('OCR_SERVICE');

// Reading one receipt takes about 1 second; give up after 30 seconds
export const OCR_TIMEOUT_MS = 30_000;
