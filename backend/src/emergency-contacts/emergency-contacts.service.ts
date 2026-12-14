// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UsersService } from '../users/users.service';
import { CreateEmergencyContactDto } from './dto/create-emergency-contact.dto';
import { UpdateEmergencyContactDto } from './dto/update-emergency-contact.dto';
import { EmergencyContact } from './entities/emergency-contact.entity';

// Business rule: SOS alerts go to at most 3 people
export const MAX_EMERGENCY_CONTACTS = 3;

@Injectable()
export class EmergencyContactsService {
  constructor(
    @InjectRepository(EmergencyContact)
    private readonly contactsRepo: Repository<EmergencyContact>,
    private readonly usersService: UsersService,
  ) {}

  // Every query filters by userId, so a user only ever sees their own contacts
  findMine(userId: string) {
    return this.contactsRepo.find({
      where: { userId },
      order: { createdAt: 'ASC' },
    });
  }

  async create(userId: string, dto: CreateEmergencyContactDto) {
    const count = await this.contactsRepo.countBy({ userId });
    if (count >= MAX_EMERGENCY_CONTACTS) {
      throw new BadRequestException(
        `You can save at most ${MAX_EMERGENCY_CONTACTS} emergency contacts. Delete one to add another.`,
      );
    }
    await this.ensurePhoneAllowed(userId, dto.phone);

    const contact = this.contactsRepo.create({
      userId,
      name: dto.name,
      phone: dto.phone,
      relation: dto.relation,
    });
    return this.contactsRepo.save(contact);
  }

  async update(userId: string, id: string, dto: UpdateEmergencyContactDto) {
    const contact = await this.findOwnContact(userId, id);

    if (dto.phone !== undefined && dto.phone !== contact.phone) {
      await this.ensurePhoneAllowed(userId, dto.phone);
      contact.phone = dto.phone;
    }
    if (dto.name !== undefined) contact.name = dto.name;
    if (dto.relation !== undefined) contact.relation = dto.relation;

    return this.contactsRepo.save(contact);
  }

  async remove(userId: string, id: string) {
    const contact = await this.findOwnContact(userId, id);
    await this.contactsRepo.remove(contact);
    return { message: 'Emergency contact deleted' };
  }

  // Looks for the contact ONLY among this user's contacts. Someone else's
  // contact id therefore gives 404, exactly like an id that does not exist
  // (this route is under /users/me, so it only knows "my" contacts).
  private async findOwnContact(userId: string, id: string) {
    const contact = await this.contactsRepo.findOneBy({ id, userId });
    if (!contact) {
      throw new NotFoundException('Emergency contact not found');
    }
    return contact;
  }

  private async ensurePhoneAllowed(userId: string, phone: string) {
    // An SOS alert sent to your own phone would help nobody
    const user = await this.usersService.findById(userId);
    if (user?.phone === phone) {
      throw new BadRequestException(
        'You cannot add your own number as an emergency contact',
      );
    }
    if (await this.contactsRepo.existsBy({ userId, phone })) {
      throw new ConflictException(
        'This number is already one of your emergency contacts',
      );
    }
  }
}
