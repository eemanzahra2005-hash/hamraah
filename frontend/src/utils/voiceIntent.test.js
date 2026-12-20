// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { describe, expect, it } from 'vitest'
import { normalise, parseVoiceIntent } from './voiceIntent'

// Fix: voice booking. The offline keyword rules (used when the server
// cannot be reached). The same sentences as the backend's rule tests, so
// both copies give the same answer.
describe('parseVoiceIntent (offline keyword rules)', () => {
  it.each(['en', 'ur'])('English: "Front left tyre is flat near Faisal Mosque" (%s)', (lang) => {
    expect(parseVoiceIntent('Front left tyre is flat near Faisal Mosque', lang)).toEqual({
      serviceCode: 'TYRE',
      tyrePosition: 'FRONT_LEFT',
      problem: 'PUNCTURE',
      placeText: 'Faisal Mosque',
      confidence: 0.75,
      provider: 'offline',
    })
  })

  it.each(['en', 'ur'])('Roman Urdu: "Petrol khatam ho gaya hai" (%s)', (lang) => {
    const intent = parseVoiceIntent('Petrol khatam ho gaya hai', lang)
    expect(intent.serviceCode).toBe('FUEL')
    expect(intent.confidence).toBeGreaterThanOrEqual(0.7)
    expect(intent.placeText).toBeUndefined()
    expect(intent.litres).toBeUndefined() // no number was said, none is guessed
  })

  it.each(['en', 'ur'])('Roman Urdu: "Battery dead hai G-9 mein" (%s)', (lang) => {
    expect(parseVoiceIntent('Battery dead hai G-9 mein', lang)).toMatchObject({
      serviceCode: 'BATTERY',
      placeText: 'G-9',
    })
  })

  it.each([
    ['میرا پٹرول ختم ہو گیا ہے', 'FUEL'],
    ['ٹائر پنکچر ہو گیا ہے', 'TYRE'],
    ['بیٹری ڈیڈ ہے، جی نائن میں ہوں', 'BATTERY'],
    ['گاڑی بند ہو گئی، اسٹارٹ نہیں ہو رہی', 'MECHANIC'],
    ['گاڑی کھینچ کر لے جائیں', 'TOWING'],
  ])('Urdu script: "%s" -> %s', (text, service) => {
    expect(parseVoiceIntent(text, 'ur').serviceCode).toBe(service)
  })

  it('reads litres in digits, words and Urdu ("3 litre", "paanch litre", "تین لیٹر")', () => {
    expect(parseVoiceIntent('petrol khatam, 3 litre chahiye', 'ur').litres).toBe(3)
    expect(parseVoiceIntent('paanch litre petrol', 'ur').litres).toBe(5)
    expect(parseVoiceIntent('تین لیٹر پٹرول', 'ur').litres).toBe(3)
    // "F-7" is a sector, not 7 litres
    expect(parseVoiceIntent('petrol khatam F-7 mein', 'ur').litres).toBeUndefined()
  })

  it('finds the place after "near" (English) and before "ke paas" (Urdu)', () => {
    expect(
      parseVoiceIntent('Mera petrol khatam ho gaya hai, 3 litre chahiye, F-7 Markaz ke paas', 'ur').placeText,
    ).toBe('F-7 Markaz')
    expect(parseVoiceIntent('I ran out of petrol near Faisal Mosque, please hurry', 'en').placeText).toBe(
      'Faisal Mosque',
    )
    expect(parseVoiceIntent('میں بلیو ایریا کے پاس ہوں، پٹرول ختم', 'ur').placeText).toBe('بلیو ایریا')
  })

  it('a bike tyre is FRONT or REAR only', () => {
    expect(parseVoiceIntent('bike ka pichla tyre puncture', 'ur')).toMatchObject({
      serviceCode: 'TYRE',
      vehicleType: 'BIKE',
      tyrePosition: 'REAR',
    })
  })

  it('returns no service (confidence 0) when nothing matches, also for empty text', () => {
    expect(parseVoiceIntent('hello, how are you?', 'en')).toEqual({
      serviceCode: null,
      confidence: 0,
      provider: 'offline',
    })
    expect(parseVoiceIntent('', 'en').serviceCode).toBeNull()
    expect(parseVoiceIntent(undefined).serviceCode).toBeNull()
  })

  it('does not find a short keyword inside another word ("tel" in "telephone")', () => {
    expect(parseVoiceIntent('my telephone is broken', 'en').serviceCode).toBeNull()
  })

  it('normalise(): lower case, Urdu digits, Arabic yeh/kaf, punctuation', () => {
    expect(normalise('Petrol!! ۳ لیٹر، 2.5 L.')).toBe('petrol 3 لیٹر 2.5 l')
    expect(normalise('كي')).toBe('کی')
  })
})
