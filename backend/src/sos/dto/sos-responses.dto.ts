// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { ApiProperty } from '@nestjs/swagger';
import { SosStatus } from '../../common/enums';

// Response shapes of the SOS routes, as classes only so that Swagger can
// show them. SosService builds plain objects of the same shape.

class PersonDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Ayesha Khan' })
  name: string;
}

class SosCustomerDto extends PersonDto {
  @ApiProperty({ example: '03214567890' })
  phone: string;
}

export class SosAlertDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ enum: SosStatus, example: SosStatus.OPEN })
  status: SosStatus;

  @ApiProperty({ example: 33.7108 })
  lat: number;

  @ApiProperty({ example: 73.0612 })
  lng: number;

  @ApiProperty({
    example: 'https://www.google.com/maps/search/?api=1&query=33.7108,73.0612',
  })
  mapsUrl: string;

  @ApiProperty({ type: String, nullable: true })
  message: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  requestId: string | null;

  @ApiProperty({ type: SosCustomerDto })
  customer: SosCustomerDto;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty({ type: Date, nullable: true })
  resolvedAt: Date | null;

  @ApiProperty({ type: PersonDto, nullable: true })
  resolvedBy: PersonDto | null;

  @ApiProperty({ type: String, nullable: true })
  resolutionNote: string | null;
}

class EmergencyNumberDto {
  @ApiProperty({ example: 'Rescue 1122' })
  name: string;

  @ApiProperty({ example: '1122' })
  number: string;

  @ApiProperty({ example: 'Ambulance, fire and road accidents' })
  for: string;
}

class ContactMessageDto {
  @ApiProperty({ format: 'uuid' })
  contactId: string;

  @ApiProperty({ example: 'Bilal Khan' })
  name: string;

  @ApiProperty({ example: '03001112233' })
  phone: string;

  @ApiProperty({ example: 'BROTHER' })
  relation: string;

  @ApiProperty({
    description: 'Ready to send',
    example:
      'Assalam o Alaikum Bilal Khan, this is Ayesha Khan.\nI need help, mujhe madad chahiye (Hamraah SOS).\nMy location: https://www.google.com/maps/search/?api=1&query=33.7108,73.0612\nIf you cannot reach me, call Rescue 1122 or Police 15.',
  })
  text: string;

  @ApiProperty({ example: 'sms:03001112233?body=Assalam%20o%20Alaikum...' })
  smsUrl: string;

  @ApiProperty({
    example: 'https://wa.me/923001112233?text=Assalam%20o%20Alaikum...',
  })
  whatsappUrl: string;
}

class SosNotifiedDto {
  @ApiProperty({ example: true })
  admins: boolean;

  @ApiProperty({
    example: false,
    description: "The partner of the provider on the customer's active job",
  })
  partner: boolean;
}

export class SosResponseDto {
  @ApiProperty({ type: SosAlertDto })
  sos: SosAlertDto;

  @ApiProperty({ type: [EmergencyNumberDto] })
  emergencyNumbers: EmergencyNumberDto[];

  @ApiProperty({
    example: 'https://www.google.com/maps/search/?api=1&query=33.7108,73.0612',
  })
  mapsUrl: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'http://localhost:4000/api/track/kT3x9...',
    description: 'Live tracking of the active request (null = none)',
  })
  shareUrl: string | null;

  @ApiProperty({ type: [ContactMessageDto] })
  contactMessages: ContactMessageDto[];

  @ApiProperty({ type: SosNotifiedDto })
  notified: SosNotifiedDto;
}
