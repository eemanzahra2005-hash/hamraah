// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';
import { Role } from '../common/enums';
import { CreateSosDto, QuerySosDto, ResolveSosDto } from './dto/sos.dto';
import { SosAlertDto, SosResponseDto } from './dto/sos-responses.dto';
import { SosService } from './sos.service';

// Day 6: POST /api/sos, the customer's emergency button
@ApiTags('SOS')
@ApiBearerAuth()
@Controller('sos')
export class SosController {
  constructor(private readonly sosService: SosService) {}

  @Roles(Role.CUSTOMER)
  // Generous, but stops a stuck button from flooding the admins
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  @ApiOperation({
    summary:
      'CUSTOMER: SOS. Saves the alert, notifies admins (and the partner of the active job), and returns 1122 / 130 / 15, a map link, the tracking link and a text for each emergency contact',
  })
  @ApiCreatedResponse({ type: SosResponseDto })
  @ApiBadRequestResponse({
    description: 'lat / lng missing or outside Islamabad/Rawalpindi',
  })
  @ApiForbiddenResponse({ description: 'Not a CUSTOMER' })
  @ApiNotFoundResponse({ description: 'requestId is not one of my requests' })
  raise(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateSosDto,
    @Req() req: Request,
  ) {
    // e.g. "http://localhost:4000/api" ("api" is the global prefix)
    const apiBaseUrl = `${req.protocol}://${req.get('host')}/api`;
    return this.sosService.raise(user, dto, apiBaseUrl);
  }
}

// Day 6: the admins' SOS screen. @Roles on the CLASS: ADMIN only (403).
@ApiTags('SOS')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Not an ADMIN' })
@Roles(Role.ADMIN)
@Controller('admin/sos')
export class AdminSosController {
  constructor(private readonly sosService: SosService) {}

  @Get()
  @ApiOperation({
    summary: 'ADMIN: SOS alerts, OPEN first, filter by status',
  })
  @ApiOkResponse({ description: '{ data: SosAlert[], meta }' })
  findAll(@Query() query: QuerySosDto) {
    return this.sosService.findAll(query);
  }

  @Patch(':id/resolve')
  @ApiOperation({ summary: 'ADMIN: mark an SOS as resolved (with a note)' })
  @ApiOkResponse({ type: SosAlertDto })
  @ApiNotFoundResponse({ description: 'SOS alert not found' })
  @ApiConflictResponse({ description: 'Already resolved' })
  resolve(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolveSosDto,
  ) {
    return this.sosService.resolve(admin, id, dto);
  }
}
