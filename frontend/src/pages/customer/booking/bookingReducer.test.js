// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { describe, expect, it } from 'vitest'
import { bookingReducer, detailsFromUrl, initialBooking, STEP, validateStep } from './bookingReducer'

// Day 13: the booking wizard's rules. validateStep() is a pure function,
// so every rule of every step can be tested without drawing the wizard.
// The limits are the backend DTO's (FuelDetailsDto, CreateRequestDto ...).

const car = { id: 'v1', spec: { type: 'CAR', fuelType: 'PETROL', tankCapacity: 8 } }
const bike = { id: 'v2', spec: { type: 'BIKE', fuelType: 'PETROL', tankCapacity: 10 } }
const blueArea = { lat: 33.7077, lng: 73.0498 } // Islamabad
const lahore = { lat: 31.5204, lng: 74.3587 } // outside the service area

// A booking at a given step, with the given service details
const booking = (overrides) => ({ ...initialBooking, ...overrides })

describe('validateStep: vehicle and service', () => {
  it('step 1 needs a vehicle, step 2 a service', () => {
    expect(validateStep(STEP.vehicle, booking(), undefined)).toHaveProperty('vehicleId')
    expect(validateStep(STEP.vehicle, booking({ vehicleId: 'v1' }), car)).toEqual({})
    expect(validateStep(STEP.service, booking(), car)).toHaveProperty('serviceCode')
    expect(validateStep(STEP.service, booking({ serviceCode: 'FUEL' }), car)).toEqual({})
  })
})

describe('validateStep: details of each service', () => {
  const details = (serviceCode, values, vehicle = car) =>
    validateStep(STEP.details, booking({ serviceCode, details: values }), vehicle)

  it('FUEL: 2 litres up to the tank size (8 L here), at most 2 decimals', () => {
    expect(details('FUEL', { litres: '3' })).toEqual({})
    expect(details('FUEL', { litres: '2.5' })).toEqual({})
    expect(details('FUEL', { litres: '1' }).litres).toBe('Choose 2 to 8 litres.')
    expect(details('FUEL', { litres: '9' }).litres).toBe('Choose 2 to 8 litres.')
    expect(details('FUEL', { litres: '2.555' }).litres).toMatch(/2 decimals/)
    expect(details('FUEL', { litres: 'abc' })).toHaveProperty('litres')
  })

  it('TYRE: a car has 4 corners, a bike FRONT / REAR', () => {
    const tyre = { tyrePosition: 'FRONT_LEFT', problem: 'PUNCTURE', tubeType: 'TUBELESS' }
    expect(details('TYRE', tyre, car)).toEqual({})
    expect(details('TYRE', tyre, bike)).toHaveProperty('tyrePosition')
    expect(details('TYRE', { ...tyre, tyrePosition: 'FRONT' }, bike)).toEqual({})
    expect(details('TYRE', { ...tyre, problem: '' })).toHaveProperty('problem')
  })

  it('MECHANIC: a problem type and 5 to 500 characters of notes', () => {
    expect(details('MECHANIC', { problem: 'OVERHEATING', notes: 'Smoke from the bonnet' })).toEqual({})
    const errors = details('MECHANIC', { problem: '', notes: '  hot ' })
    expect(Object.keys(errors).sort()).toEqual(['notes', 'problem'])
    expect(details('MECHANIC', { problem: 'OVERHEATING', notes: 'x'.repeat(501) })).toHaveProperty('notes')
  })

  it('TOWING: a drop-off address and a point inside Islamabad / Rawalpindi', () => {
    expect(details('TOWING', { dropOffAddress: 'Honda workshop, I-9', dropOff: blueArea })).toEqual({})
    expect(details('TOWING', { dropOffAddress: 'I-9', dropOff: null })).toMatchObject({
      dropOffAddress: expect.any(String),
      dropOff: expect.stringMatching(/map/),
    })
    expect(details('TOWING', { dropOffAddress: 'A workshop in Lahore', dropOff: lahore }).dropOff).toMatch(
      /inside Islamabad or Rawalpindi/,
    )
  })

  it('no service chosen yet: the details step sends the user back', () => {
    expect(details('', {})).toHaveProperty('serviceCode')
  })
})

describe('validateStep: location and providers', () => {
  it('location: a pin inside the service area and an address of 5+ characters', () => {
    expect(validateStep(STEP.location, booking({ location: blueArea, address: 'Near Centaurus' }), car)).toEqual({})
    expect(validateStep(STEP.location, booking({ location: null, address: '' }), car)).toMatchObject({
      location: expect.any(String),
      address: expect.any(String),
    })
    expect(validateStep(STEP.location, booking({ location: lahore, address: 'Mall Road' }), car).location).toMatch(
      /Islamabad and Rawalpindi/,
    )
  })

  it('providers: wait for the quote; no provider free = a clear message', () => {
    expect(validateStep(STEP.providers, booking({ quote: null }), car).quote).toMatch(/Wait/)
    expect(validateStep(STEP.providers, booking({ quote: { providers: [] } }), car).quote).toMatch(/No provider/)
    expect(validateStep(STEP.providers, booking({ quote: { providers: [{ id: 'p1' }] } }), car)).toEqual({})
  })
})

describe('bookingReducer', () => {
  it('changing the service resets its details and throws away the old quote', () => {
    const before = booking({ serviceCode: 'FUEL', details: { litres: '5' }, quote: { total: 900 }, providerId: 'p1' })
    const after = bookingReducer(before, { type: 'SET_SERVICE', serviceCode: 'MECHANIC' })
    expect(after).toMatchObject({
      serviceCode: 'MECHANIC',
      details: { problem: '', notes: '' },
      quote: null,
      providerId: '',
    })
  })

  it('typing in a field clears only that field’s error', () => {
    const before = booking({ details: { litres: '1' }, errors: { litres: 'Too few', address: 'Too short' } })
    const after = bookingReducer(before, { type: 'SET_DETAIL', field: 'litres', value: '4' })
    expect(after.errors).toEqual({ litres: undefined, address: 'Too short' })
  })

  it('details from a URL keep only values the form itself offers', () => {
    const params = new URLSearchParams('problem=OVERHEATING&notes=Temperature light is on&evil=1')
    expect(detailsFromUrl('MECHANIC', params)).toEqual({ problem: 'OVERHEATING', notes: 'Temperature light is on' })
    expect(detailsFromUrl('MECHANIC', new URLSearchParams('problem=DROP_TABLE'))).toEqual({})
  })
})
