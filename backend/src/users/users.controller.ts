// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../common/enums';
import { ChangePasswordDto } from './dto/change-password.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UsersService } from './users.service';

// No @Public() here, so the global JwtAuthGuard requires a token for every route.
// The "me" routes work on the logged-in user's own id (from @CurrentUser), never
// on an id sent by the client, so nobody can edit another person's profile.
@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'My profile' })
  getProfile(@CurrentUser('id') userId: string) {
    return this.usersService.getProfile(userId);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update my name, phone or city' })
  updateProfile(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(userId, dto);
  }

  @Patch('me/password')
  @ApiOperation({ summary: 'Change my password (old password required)' })
  changePassword(
    @CurrentUser('id') userId: string,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.usersService.changePassword(userId, dto);
  }

  // ---------- ADMIN only: RolesGuard checks @Roles ----------

  @Roles(Role.ADMIN)
  @Get()
  @ApiOperation({ summary: 'ADMIN: list users with filters and pagination' })
  @ApiForbiddenResponse({ description: 'Not an ADMIN' })
  findAll(@Query() query: QueryUsersDto) {
    return this.usersService.findAll(query);
  }

  // UI round "professional tables": one user, for the details drawer of a
  // deep link (/admin/users?id=...) when that user is not on the current
  // page of the table. Declared AFTER @Get('me'), so "me" is never read as
  // an id; ParseUUIDPipe answers 400 to anything that is not a UUID.
  @Roles(Role.ADMIN)
  @Get(':id')
  @ApiOperation({ summary: 'ADMIN: one user by id' })
  @ApiForbiddenResponse({ description: 'Not an ADMIN' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.getProfile(id);
  }

  // ParseUUIDPipe: a bad id ("abc") gets 400 before the database is queried
  @Roles(Role.ADMIN)
  @Patch(':id/status')
  @ApiOperation({ summary: 'ADMIN: activate or deactivate a user' })
  @ApiForbiddenResponse({ description: 'Not an ADMIN' })
  setStatus(
    @CurrentUser('id') adminId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.usersService.setStatus(adminId, id, dto.isActive);
  }
}
