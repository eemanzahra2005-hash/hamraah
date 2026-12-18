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
import { MAX_WARNING_PHOTO_MB, WARNING_PHOTO_FIELD } from './ml.constants';

// Day 12: the same pattern as @ReceiptUpload() (Day 5), for a dashboard
// photo: JPG, PNG or WEBP (what the ML service reads), at most 5 MB.
const PHOTO_TYPES_REGEX = /^image\/(jpeg|png|webp)$/;
const PHOTO_TYPES_LABEL = 'JPG, PNG or WEBP';

export function WarningPhotoUpload() {
  return applyDecorators(
    UseInterceptors(
      FileInterceptor(WARNING_PHOTO_FIELD, {
        // A little over 5 MB, so ParseFilePipe (not Multer) gives the
        // friendly 400 message for a 5.1 MB photo
        limits: { fileSize: MULTER_HARD_LIMIT_BYTES + 1024 * 1024, files: 1 },
      }),
    ),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      description: `A photo of the dashboard with the warning lights on: ${PHOTO_TYPES_LABEL}, at most ${MAX_WARNING_PHOTO_MB} MB`,
      schema: {
        type: 'object',
        required: [WARNING_PHOTO_FIELD],
        properties: {
          [WARNING_PHOTO_FIELD]: { type: 'string', format: 'binary' },
        },
      },
    }),
    ApiBadRequestResponse({
      description: `No file, over ${MAX_WARNING_PHOTO_MB} MB, not ${PHOTO_TYPES_LABEL}, or a damaged photo`,
    }),
    ApiPayloadTooLargeResponse({ description: 'File far too large (Multer)' }),
  );
}

// ParseFilePipe runs BEFORE the controller method. FileTypeValidator reads
// the first bytes of the file (magic numbers), so a text file renamed
// dashboard.png is refused here and never reaches the ML service.
export const warningPhotoPipe = new ParseFilePipe({
  validators: [
    new MaxFileSizeValidator({
      maxSize: MAX_WARNING_PHOTO_MB * 1024 * 1024,
      errorMessage: `The photo must be ${MAX_WARNING_PHOTO_MB} MB or smaller`,
    }),
    new FileTypeValidator({
      fileType: PHOTO_TYPES_REGEX,
      overrideMimeType: true,
      errorMessage: `Only ${PHOTO_TYPES_LABEL} photos are allowed`,
    }),
  ],
});
