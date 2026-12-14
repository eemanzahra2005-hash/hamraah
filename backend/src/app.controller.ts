// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service';
import { Public } from './auth/decorators/public.decorator';

@ApiTags('Health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  // GET /api/health - public, used to check the API and database are up
  @Public()
  @Get('health')
  getHealth() {
    return this.appService.getHealth();
  }
}
