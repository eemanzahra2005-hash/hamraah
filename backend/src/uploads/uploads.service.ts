// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  DOCUMENT_EXTENSIONS,
  UPLOADS_DIR,
  UPLOADS_URL_PREFIX,
} from './uploads.constants';

// Saves uploaded documents to backend/uploads with Node's fs module.
// Multer keeps the file in memory (file.buffer) until ParseFilePipe has
// checked its size and type, so an invalid file never touches the disk.
@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);

  constructor() {
    // Create backend/uploads on startup (recursive: no error if it exists)
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  // Writes the file under a random name and returns its public URL,
  // e.g. "/uploads/provider-1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed.pdf".
  // prefix ("partner" / "provider") only makes the folder easier to read.
  async saveDocument(file: Express.Multer.File, prefix: string) {
    const extension = DOCUMENT_EXTENSIONS[file.mimetype] ?? '';
    const fileName = `${prefix}-${randomUUID()}${extension}`;
    await fs.promises.writeFile(path.join(UPLOADS_DIR, fileName), file.buffer);
    return `${UPLOADS_URL_PREFIX}${fileName}`;
  }

  // Deletes an old document after a new one replaced it.
  // path.basename keeps only the file name, so a stored URL can never point
  // outside backend/uploads. A missing file is not an error.
  async deleteDocument(url: string | null) {
    if (!url?.startsWith(UPLOADS_URL_PREFIX)) return;
    const filePath = path.join(UPLOADS_DIR, path.basename(url));
    try {
      await fs.promises.unlink(filePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.logger.warn(`Could not delete ${filePath}: ${String(error)}`);
      }
    }
  }
}
