// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import * as path from 'node:path';

// Documents are saved in backend/uploads (git-ignored) and served as static
// files under http://localhost:4000/uploads/<file name> (see main.ts)
export const UPLOADS_DIR = path.join(process.cwd(), 'uploads');
export const UPLOADS_URL_PREFIX = '/uploads/';

// Name of the multipart form field that carries the file
export const DOCUMENT_FIELD = 'document';

// Business rule: a document is at most 3 MB (checked by ParseFilePipe)
export const MAX_DOCUMENT_MB = 3;
export const MAX_DOCUMENT_BYTES = MAX_DOCUMENT_MB * 1024 * 1024;

// Safety net for Multer itself: anything above 5 MB is cut off while it is
// still arriving (413), so a huge upload never fills the server's memory.
export const MULTER_HARD_LIMIT_BYTES = 5 * 1024 * 1024;

// Allowed types and the file extension we save each one with.
// The extension comes from the REAL type (read from the file's first bytes),
// never from the name the user sent, so "virus.exe" renamed to "cnic.jpg"
// is refused, and no user-chosen name ever reaches the disk.
export const DOCUMENT_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};
export const DOCUMENT_TYPES_REGEX =
  /^(image\/(jpeg|png|webp)|application\/pdf)$/;
export const DOCUMENT_TYPES_LABEL = 'JPG, PNG, WEBP or PDF';
