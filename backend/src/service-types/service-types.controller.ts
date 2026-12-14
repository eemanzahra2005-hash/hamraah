// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { ServiceTypesService } from './service-types.service';

// @Public() on the class: every route of this controller is open (no token)
@ApiTags('Service Types')
@Public()
@Controller('service-types')
export class ServiceTypesController {
  constructor(private readonly serviceTypesService: ServiceTypesService) {}

  // GET /api/service-types - public list shown on the home screen
  @Get()
  findAll() {
    return this.serviceTypesService.findActive();
  }
}
