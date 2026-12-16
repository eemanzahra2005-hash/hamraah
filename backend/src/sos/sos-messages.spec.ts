// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 6: the SOS texts and links (pure functions)
import {
  contactMessage,
  EMERGENCY_NUMBERS,
  googleMapsUrl,
  internationalNumber,
  sosText,
} from './sos-messages';

describe('SOS messages', () => {
  const mapsUrl = googleMapsUrl(33.7108, 73.0612);

  it('lists Rescue 1122, Motorway Police 130 and Police 15', () => {
    expect(EMERGENCY_NUMBERS.map((entry) => entry.number)).toEqual([
      '1122',
      '130',
      '15',
    ]);
  });

  it('builds a Google Maps link (at most 6 decimals, about 10 cm)', () => {
    expect(mapsUrl).toBe(
      'https://www.google.com/maps/search/?api=1&query=33.7108,73.0612',
    );
    expect(googleMapsUrl(33.123456789, 73.987654321)).toContain(
      'query=33.123457,73.987654',
    );
  });

  it('turns 03xx numbers into the 92 format that WhatsApp needs', () => {
    expect(internationalNumber('03001234567')).toBe('923001234567');
    expect(internationalNumber('0300-123 4567')).toBe('923001234567');
    expect(internationalNumber('923001234567')).toBe('923001234567');
  });

  it('writes the text with the name, location, tracking link and message', () => {
    const text = sosText({
      contactName: 'Bilal',
      userName: 'Ayesha Khan',
      mapsUrl,
      shareUrl: 'http://localhost:4000/api/track/abc',
      message: 'Car hit a pole',
    });
    expect(text).toBe(
      [
        'Assalam o Alaikum Bilal, this is Ayesha Khan.',
        'I need help, mujhe madad chahiye (Hamraah SOS).',
        '"Car hit a pole"',
        `My location: ${mapsUrl}`,
        'Follow my Hamraah help live: http://localhost:4000/api/track/abc',
        'If you cannot reach me, call Rescue 1122 or Police 15.',
      ].join('\n'),
    );
  });

  it('leaves out the tracking link and the message when there are none', () => {
    const text = sosText({
      contactName: 'Bilal',
      userName: 'Ayesha',
      mapsUrl,
      shareUrl: null,
      message: null,
    });
    expect(text).not.toContain('Follow my');
    expect(text).not.toContain('"');
    expect(text.split('\n')).toHaveLength(4);
  });

  it('gives SMS and WhatsApp links with the text already filled in', () => {
    const message = contactMessage(
      { id: 'c1', name: 'Bilal', phone: '03001112233', relation: 'BROTHER' },
      { userName: 'Ayesha', mapsUrl, shareUrl: null, message: null },
    );
    expect(message.contactId).toBe('c1');
    expect(message.smsUrl).toBe(
      `sms:03001112233?body=${encodeURIComponent(message.text)}`,
    );
    expect(message.whatsappUrl).toBe(
      `https://wa.me/923001112233?text=${encodeURIComponent(message.text)}`,
    );
    expect(decodeURIComponent(message.whatsappUrl)).toContain(mapsUrl);
  });
});
