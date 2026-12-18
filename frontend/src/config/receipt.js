// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// The fuel receipt photo (POST /api/requests/:id/fuel-receipt, field
// "receipt"). The SAME limits as the backend (receipt-upload.ts), checked
// here first so the user gets the message before a 5 MB upload, not after.
// Used by the customer's receipt card (Day 9) and the provider's
// "Complete the job" form (Day 10).

export const RECEIPT_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_RECEIPT_MB = 5

// Colour and sentence for each OCR result
export const RECEIPT_TONE = { MATCH: 'success', MISMATCH: 'danger', UNREADABLE: 'warning' }
export const RECEIPT_TEXT = {
  MATCH: 'The pump receipt matches the order (within 5%).',
  MISMATCH: 'The pump receipt does not match the order. Hamraah support and the pump have been told.',
  UNREADABLE: 'The receipt photo could not be read clearly. Hamraah support will check it by hand.',
}

// '' when the file may be sent, else the reason it may not
export function checkReceiptFile(file) {
  if (!file) return ''
  if (!RECEIPT_TYPES.includes(file.type)) return 'Choose a JPG, PNG or WEBP photo of the receipt.'
  if (file.size > MAX_RECEIPT_MB * 1024 * 1024) return `The photo must be ${MAX_RECEIPT_MB} MB or smaller.`
  return ''
}
