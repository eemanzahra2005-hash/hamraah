// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationsModule } from '../notifications/notifications.module';
import { Partner } from '../partners/entities/partner.entity';
import { ProvidersModule } from '../providers/providers.module';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { UploadsModule } from '../uploads/uploads.module';
import { FuelReceiptsController } from './fuel-receipts.controller';
import { FuelReceiptsService } from './fuel-receipts.service';
import { OCR_SERVICE } from './ocr.constants';
import { TesseractOcrService } from './tesseract-ocr.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ServiceRequest, Partner]),
    ProvidersModule, // "is this my job?"
    UploadsModule, // save the receipt photo
    NotificationsModule, // MISMATCH -> partner + admins
  ],
  controllers: [FuelReceiptsController],
  providers: [
    // Custom provider with a token: FuelReceiptsService asks for
    // OCR_SERVICE and gets Tesseract. A test can give a fake instead.
    { provide: OCR_SERVICE, useClass: TesseractOcrService },
    FuelReceiptsService,
  ],
})
export class ReceiptsModule {}
