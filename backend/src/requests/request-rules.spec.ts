// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 4 tests for the detail rules that depend on the customer's vehicle,
// plus the small request helpers (OTP, share token, first name).
import { BadRequestException } from '@nestjs/common';
import {
  FuelType,
  ServiceCode,
  TyrePosition,
  VehicleType,
} from '../common/enums';
import { assertDetailsFitVehicle } from './request-rules';
import {
  firstName,
  generateOtp,
  generateShareToken,
  otpMatches,
} from './request-utils';

const alto = {
  plateNumber: 'ICT-AQB-482',
  spec: {
    type: VehicleType.CAR,
    make: 'Suzuki',
    model: 'Alto',
    fuelType: FuelType.PETROL,
    tankCapacity: 27,
  },
};
const cd70 = {
  plateNumber: 'RIC-19-7731',
  spec: {
    type: VehicleType.BIKE,
    make: 'Honda',
    model: 'CD 70',
    fuelType: FuelType.PETROL,
    tankCapacity: 8.5,
  },
};

describe('assertDetailsFitVehicle', () => {
  it('accepts petrol for a petrol car', () => {
    expect(() =>
      assertDetailsFitVehicle(
        ServiceCode.FUEL,
        { litres: 5, fuelType: FuelType.PETROL },
        alto,
      ),
    ).not.toThrow();
  });

  it('refuses diesel for a petrol car (it would damage the engine)', () => {
    expect(() =>
      assertDetailsFitVehicle(
        ServiceCode.FUEL,
        { litres: 5, fuelType: FuelType.DIESEL },
        alto,
      ),
    ).toThrow(
      new BadRequestException(
        'Your Suzuki Alto (ICT-AQB-482) uses PETROL, not DIESEL',
      ),
    );
  });

  it('refuses more litres than the tank holds', () => {
    expect(() =>
      assertDetailsFitVehicle(
        ServiceCode.FUEL,
        { litres: 10, fuelType: FuelType.PETROL },
        cd70,
      ),
    ).toThrow(
      'The tank of a Honda CD 70 holds 8.5 L, so ask for at most 8.5 L',
    );
  });

  it('a bike has a FRONT and a REAR tyre, a car has four corners', () => {
    const tyre = (tyrePosition: TyrePosition) => ({ tyrePosition });
    expect(() =>
      assertDetailsFitVehicle(ServiceCode.TYRE, tyre(TyrePosition.REAR), cd70),
    ).not.toThrow();
    expect(() =>
      assertDetailsFitVehicle(
        ServiceCode.TYRE,
        tyre(TyrePosition.REAR_LEFT),
        cd70,
      ),
    ).toThrow('tyrePosition for a bike must be one of: FRONT, REAR');
    expect(() =>
      assertDetailsFitVehicle(
        ServiceCode.TYRE,
        tyre(TyrePosition.FRONT_RIGHT),
        alto,
      ),
    ).not.toThrow();
    expect(() =>
      assertDetailsFitVehicle(ServiceCode.TYRE, tyre(TyrePosition.FRONT), alto),
    ).toThrow(BadRequestException);
  });

  it('has no vehicle rule for the other services', () => {
    expect(() =>
      assertDetailsFitVehicle(ServiceCode.MECHANIC, {}, cd70),
    ).not.toThrow();
  });
});

describe('request helpers', () => {
  it('the OTP is always 4 digits (leading zeros kept)', () => {
    for (let i = 0; i < 200; i++) {
      expect(generateOtp()).toMatch(/^\d{4}$/);
    }
  });

  it('share tokens are long, URL-safe and different every time', () => {
    const a = generateShareToken();
    const b = generateShareToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(a).not.toBe(b);
  });

  it('otpMatches compares exactly', () => {
    expect(otpMatches('0427', '0427')).toBe(true);
    expect(otpMatches('0427', '0428')).toBe(false);
    expect(otpMatches('0427', '427')).toBe(false); // different length
    expect(otpMatches(null, '0427')).toBe(false);
  });

  it('firstName keeps only the first word', () => {
    expect(firstName('  Usman   Ghani ')).toBe('Usman');
    expect(firstName('Tahir')).toBe('Tahir');
  });
});
