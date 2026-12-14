// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from '../users/users.module';
import { EmergencyContactsController } from './emergency-contacts.controller';
import { EmergencyContactsService } from './emergency-contacts.service';
import { EmergencyContact } from './entities/emergency-contact.entity';

@Module({
  // UsersModule: the service checks the user's own phone number
  imports: [TypeOrmModule.forFeature([EmergencyContact]), UsersModule],
  controllers: [EmergencyContactsController],
  providers: [EmergencyContactsService],
  // Exported for the SOS feature later
  exports: [EmergencyContactsService],
})
export class EmergencyContactsModule {}
