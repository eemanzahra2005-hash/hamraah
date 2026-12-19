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
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  DOCUMENT_FIELD,
  DOCUMENT_TYPES_LABEL,
  DOCUMENT_TYPES_REGEX,
  MAX_DOCUMENT_BYTES,
  MAX_DOCUMENT_MB,
  MULTER_HARD_LIMIT_BYTES,
} from './uploads.constants';

// @DocumentUpload() on a route = everything a document upload needs:
// - FileInterceptor (Multer) reads ONE file from the multipart field "document".
//   No storage option = memory storage, so file.buffer is filled in.
// - Swagger shows a "Choose file" button for the route.
// - Day 13: at most 15 uploads a minute per IP on each upload route (the
//   default is 100). An upload costs memory (the file is held in RAM) and
//   disk space, so it gets a lower limit, like login.
// applyDecorators combines several decorators into one custom decorator.
export const DOCUMENT_UPLOAD_LIMIT = { default: { limit: 15, ttl: 60_000 } };

export function DocumentUpload() {
  return applyDecorators(
    Throttle(DOCUMENT_UPLOAD_LIMIT),
    UseInterceptors(
      FileInterceptor(DOCUMENT_FIELD, {
        limits: { fileSize: MULTER_HARD_LIMIT_BYTES, files: 1 },
      }),
    ),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      description: `CNIC, licence or business registration: ${DOCUMENT_TYPES_LABEL}, at most ${MAX_DOCUMENT_MB} MB`,
      schema: {
        type: 'object',
        required: [DOCUMENT_FIELD],
        properties: {
          [DOCUMENT_FIELD]: { type: 'string', format: 'binary' },
        },
      },
    }),
    ApiBadRequestResponse({
      description: `No file, a file over ${MAX_DOCUMENT_MB} MB, or not ${DOCUMENT_TYPES_LABEL}`,
    }),
    ApiPayloadTooLargeResponse({ description: 'File far too large (Multer)' }),
    ApiTooManyRequestsResponse({
      description: 'More than 15 uploads a minute',
    }),
  );
}

// ParseFilePipe checks the file BEFORE the controller runs (400 if invalid):
//   @UploadedFile(documentFilePipe) file: Express.Multer.File
// 1. MaxFileSizeValidator: at most 3 MB
// 2. FileTypeValidator: reads the first bytes of the file ("magic numbers"),
//    so a .txt renamed to .pdf is refused. overrideMimeType replaces the type
//    the browser claimed with the real one, which picks the saved extension.
export const documentFilePipe = new ParseFilePipe({
  validators: [
    new MaxFileSizeValidator({
      maxSize: MAX_DOCUMENT_BYTES,
      errorMessage: `The document must be ${MAX_DOCUMENT_MB} MB or smaller`,
    }),
    new FileTypeValidator({
      fileType: DOCUMENT_TYPES_REGEX,
      overrideMimeType: true,
      errorMessage: `Only ${DOCUMENT_TYPES_LABEL} files are allowed`,
    }),
  ],
});
