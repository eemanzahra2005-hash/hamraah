// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PartnersModule } from '../partners/partners.module';
import { PaymentsModule } from '../payments/payments.module';
import { ProvidersModule } from '../providers/providers.module';
import { ServiceRequest } from '../requests/entities/service-request.entity';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ServiceRequest]),
    PaymentsModule, // PaymentsService.summaryFor: the payments on the invoice
    ProvidersModule, // ProvidersService.findByUser: "is this my job?"
    PartnersModule, // Day 11: PartnersService.findByOwner: "is this my rider's job?"
  ],
  controllers: [InvoicesController],
  providers: [InvoicesService],
})
export class InvoicesModule {}
