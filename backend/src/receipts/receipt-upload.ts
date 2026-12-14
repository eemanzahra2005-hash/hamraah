// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  applyDecorators,
  FileTypeValidator,
  MaxFileSizeValidator,
  ParseFilePipe,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiPayloadTooLargeResponse,
} from '@nestjs/swagger';
import { MULTER_HARD_LIMIT_BYTES } from '../uploads/uploads.constants';

// Day 5: the same pattern as @DocumentUpload() (Day 3), for a receipt PHOTO.
// Only images: Tesseract reads pictures, not PDFs.
export const RECEIPT_FIELD = 'receipt';
export const MAX_RECEIPT_MB = 5;
const RECEIPT_TYPES_REGEX = /^image\/(jpeg|png|webp)$/;
const RECEIPT_TYPES_LABEL = 'JPG, PNG or WEBP';

export function ReceiptUpload() {
  return applyDecorators(
    UseInterceptors(
      FileInterceptor(RECEIPT_FIELD, {
        // A little over 5 MB, so ParseFilePipe (not Multer) gives the
        // friendly 400 message for a 5.1 MB photo
        limits: { fileSize: MULTER_HARD_LIMIT_BYTES + 1024 * 1024, files: 1 },
      }),
    ),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      description: `A clear photo of the pump receipt: ${RECEIPT_TYPES_LABEL}, at most ${MAX_RECEIPT_MB} MB`,
      schema: {
        type: 'object',
        required: [RECEIPT_FIELD],
        properties: { [RECEIPT_FIELD]: { type: 'string', format: 'binary' } },
      },
    }),
    ApiBadRequestResponse({
      description: `No file, over ${MAX_RECEIPT_MB} MB, not ${RECEIPT_TYPES_LABEL}, or not a FUEL request`,
    }),
    ApiPayloadTooLargeResponse({ description: 'File far too large (Multer)' }),
  );
}

// Checked BEFORE the controller runs. FileTypeValidator reads the first
// bytes of the file (magic numbers), so a text file renamed .png is refused.
export const receiptFilePipe = new ParseFilePipe({
  validators: [
    new MaxFileSizeValidator({
      maxSize: MAX_RECEIPT_MB * 1024 * 1024,
      errorMessage: `The receipt photo must be ${MAX_RECEIPT_MB} MB or smaller`,
    }),
    new FileTypeValidator({
      fileType: RECEIPT_TYPES_REGEX,
      overrideMimeType: true,
      errorMessage: `Only ${RECEIPT_TYPES_LABEL} photos are allowed`,
    }),
  ],
});
