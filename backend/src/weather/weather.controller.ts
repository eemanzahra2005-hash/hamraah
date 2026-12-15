// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { ParseCoordinatePipe } from '../geo/parse-coordinate.pipe';
import { AlertsService } from './alerts.service';
import { RouteAlertsDto } from './dto/route-alerts.dto';
import {
  RouteAlertsResultDto,
  WeatherAlertsDto,
} from './dto/weather-alerts.dto';
import { MAX_ROUTE_POINTS } from './weather.constants';

// Day 6: fog, smog, rain and wind warnings. @Public() on the CLASS makes
// every route here open (no token): a driver should see a fog warning
// before signing in. The global rate limit (100 per minute) still applies.
@ApiTags('Weather')
@Public()
@Controller('weather')
export class WeatherController {
  constructor(private readonly alertsService: AlertsService) {}

  // GET /api/weather/alerts?lat=33.7108&lng=73.0612
  // ParseCoordinatePipe (Day 3): text -> number, and inside the twin cities
  @Get('alerts')
  @ApiOperation({
    summary:
      'Public: fog / rain / wind / smog alerts at one point, now and in the next 12 hours',
    description:
      'Data from Open-Meteo (cached 15 minutes). If Open-Meteo does not answer within ' +
      '5 seconds the answer is still 200: { "alerts": [], "source": "unavailable" }.',
  })
  @ApiQuery({ name: 'lat', example: 33.7108, description: 'Latitude' })
  @ApiQuery({ name: 'lng', example: 73.0612, description: 'Longitude' })
  @ApiOkResponse({ type: WeatherAlertsDto })
  @ApiBadRequestResponse({
    description:
      'Missing / invalid lat or lng, or outside Islamabad/Rawalpindi',
  })
  getAlerts(
    @Query('lat', new ParseCoordinatePipe('lat')) lat: number,
    @Query('lng', new ParseCoordinatePipe('lng')) lng: number,
  ) {
    return this.alertsService.alertsFor({ lat, lng });
  }

  // POST because a route is a LIST of points, which does not fit well in a
  // query string. Nothing is created, so it answers 200 instead of 201.
  @Post('route-alerts')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: `Public: the worst alert at each of up to ${MAX_ROUTE_POINTS} route points, and the worst level overall`,
  })
  @ApiOkResponse({ type: RouteAlertsResultDto })
  @ApiBadRequestResponse({
    description: `No points, more than ${MAX_ROUTE_POINTS}, or a point that is not a number inside Islamabad/Rawalpindi`,
  })
  routeAlerts(@Body() dto: RouteAlertsDto) {
    return this.alertsService.routeAlerts(dto.points);
  }
}
