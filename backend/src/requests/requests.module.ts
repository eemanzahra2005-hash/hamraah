// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RequestStatusHistory } from './entities/request-status-history.entity';
import { ServiceRequest } from './entities/service-request.entity';
import { RequestsService } from './requests.service';

@Module({
  imports: [TypeOrmModule.forFeature([ServiceRequest, RequestStatusHistory])],
  providers: [RequestsService],
  exports: [RequestsService],
})
export class RequestsModule {}
