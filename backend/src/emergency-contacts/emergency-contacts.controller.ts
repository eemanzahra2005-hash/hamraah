// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateEmergencyContactDto } from './dto/create-emergency-contact.dto';
import { UpdateEmergencyContactDto } from './dto/update-emergency-contact.dto';
import { EmergencyContactsService } from './emergency-contacts.service';

// CRUD for the logged-in user's emergency contacts (any role may have them).
// The user always comes from the JWT (@CurrentUser), never from the URL.
@ApiTags('Emergency Contacts')
@ApiBearerAuth()
@Controller('users/me/emergency-contacts')
export class EmergencyContactsController {
  constructor(private readonly contactsService: EmergencyContactsService) {}

  @Get()
  @ApiOperation({ summary: 'My emergency contacts (at most 3)' })
  findMine(@CurrentUser('id') userId: string) {
    return this.contactsService.findMine(userId);
  }

  @Post()
  @ApiOperation({ summary: 'Add an emergency contact' })
  @ApiBadRequestResponse({ description: 'Already 3 contacts, or own number' })
  @ApiConflictResponse({ description: 'This number is already saved' })
  create(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateEmergencyContactDto,
  ) {
    return this.contactsService.create(userId, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update one of my emergency contacts' })
  @ApiNotFoundResponse({ description: 'Not one of my contacts' })
  update(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEmergencyContactDto,
  ) {
    return this.contactsService.update(userId, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete one of my emergency contacts' })
  @ApiNotFoundResponse({ description: 'Not one of my contacts' })
  remove(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.contactsService.remove(userId, id);
  }
}
