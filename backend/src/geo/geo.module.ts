// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { GeoService } from './geo.service';

// Small shared module: any module that imports GeoModule can inject GeoService
@Module({
  providers: [GeoService],
  exports: [GeoService],
})
export class GeoModule {}
