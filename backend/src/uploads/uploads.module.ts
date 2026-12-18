// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { UploadsService } from './uploads.service';

// Imported by PartnersModule and ProvidersModule (document upload routes)
@Module({
  providers: [UploadsService],
  exports: [UploadsService],
})
export class UploadsModule {}
