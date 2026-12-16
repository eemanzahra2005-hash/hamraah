// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 6: the texts and links of an SOS. Pure functions (no database), so
// they are unit tested in sos-messages.spec.ts.

// Pakistan's emergency numbers, returned with every SOS
export const EMERGENCY_NUMBERS = [
  {
    name: 'Rescue 1122',
    number: '1122',
    for: 'Ambulance, fire and road accidents',
  },
  {
    name: 'Motorway Police',
    number: '130',
    for: 'Motorways and national highways',
  },
  { name: 'Police', number: '15', for: 'Crime, harassment and danger' },
] as const;

// A link that opens the point in Google Maps on any phone or computer
// (Google's official "Maps URLs" format)
export function googleMapsUrl(lat: number, lng: number): string {
  const round = (value: number) => Number(value.toFixed(6));
  return `https://www.google.com/maps/search/?api=1&query=${round(lat)},${round(lng)}`;
}

// "03001234567" -> "923001234567": wa.me links need the country code
// (92 = Pakistan) and no leading 0
export function internationalNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.startsWith('0') ? `92${digits.slice(1)}` : digits;
}

export interface SosTextInput {
  contactName: string;
  userName: string;
  mapsUrl: string;
  shareUrl: string | null; // live tracking of the active request
  message: string | null; // what the customer typed
}

// The text the customer can send to one emergency contact, ready to go
export function sosText(input: SosTextInput): string {
  return [
    `Assalam o Alaikum ${input.contactName}, this is ${input.userName}.`,
    'I need help, mujhe madad chahiye (Hamraah SOS).',
    input.message ? `"${input.message}"` : null,
    `My location: ${input.mapsUrl}`,
    input.shareUrl ? `Follow my Hamraah help live: ${input.shareUrl}` : null,
    'If you cannot reach me, call Rescue 1122 or Police 15.',
  ]
    .filter((line) => line !== null)
    .join('\n');
}

// One contact: the text plus links that open SMS or WhatsApp with the
// text already filled in (the customer only presses Send)
export function contactMessage(
  contact: { id: string; name: string; phone: string; relation: string },
  input: Omit<SosTextInput, 'contactName'>,
) {
  const text = sosText({ ...input, contactName: contact.name });
  const encoded = encodeURIComponent(text);
  return {
    contactId: contact.id,
    name: contact.name,
    phone: contact.phone,
    relation: contact.relation,
    text,
    smsUrl: `sms:${contact.phone}?body=${encoded}`,
    whatsappUrl: `https://wa.me/${internationalNumber(contact.phone)}?text=${encoded}`,
  };
}
