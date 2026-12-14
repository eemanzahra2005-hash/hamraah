// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 4 tests for the POLYMORPHIC "details" DTO. They run the same
// ValidationPipe options as main.ts, so they show exactly what a client
// gets back from POST /api/requests/quote.
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { FuelType, ServiceCode } from '../../common/enums';
import { QuoteRequestDto } from './quote-request.dto';
import {
  BatteryDetailsDto,
  FuelDetailsDto,
  TowingDetailsDto,
} from './request-details.dto';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

const validate = (body: object) =>
  pipe.transform(body, {
    type: 'body',
    metatype: QuoteRequestDto,
    data: '',
  }) as Promise<QuoteRequestDto>;

// The error messages of a refused body
async function errorsOf(body: object): Promise<string[]> {
  try {
    await validate(body);
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    return (error as BadRequestException).getResponse()['message'] as string[];
  }
  throw new Error('The body was accepted, but it should have been refused');
}

const base = {
  vehicleId: '8a2f4e0c-5b8e-4f8e-9c2a-1d3e4f5a6b7c',
  lat: 33.7077, // F-6 Markaz, Islamabad
  lng: 73.0498,
};

describe('QuoteRequestDto (details per service)', () => {
  it('turns FUEL details into a FuelDetailsDto (and upper-cases the codes)', async () => {
    const dto = await validate({
      ...base,
      serviceCode: 'fuel',
      details: { litres: 3, fuelType: 'petrol' },
    });
    expect(dto.serviceCode).toBe(ServiceCode.FUEL);
    expect(dto.details).toBeInstanceOf(FuelDetailsDto);
    expect(dto.details).toEqual({ litres: 3, fuelType: FuelType.PETROL });
  });

  it('refuses more than 10 litres of fuel', async () => {
    const errors = await errorsOf({
      ...base,
      serviceCode: 'FUEL',
      details: { litres: 11, fuelType: 'PETROL' },
    });
    expect(errors).toContain('details.litres must not be greater than 10');
  });

  it('refuses a field that belongs to another service', async () => {
    // tyrePosition is a TYRE field: not allowed in FUEL details
    const errors = await errorsOf({
      ...base,
      serviceCode: 'FUEL',
      details: { litres: 3, fuelType: 'PETROL', tyrePosition: 'FRONT' },
    });
    expect(errors).toContain('details.property tyrePosition should not exist');
  });

  it('MECHANIC needs a problem AND notes', async () => {
    const errors = await errorsOf({
      ...base,
      serviceCode: 'MECHANIC',
      details: { problem: 'OVERHEATING' },
    });
    expect(errors).toContain(
      'details.notes must be longer than or equal to 5 characters',
    );
  });

  it('BATTERY accepts only JUMP_START or REPLACEMENT', async () => {
    const ok = await validate({
      ...base,
      serviceCode: 'BATTERY',
      details: { batteryService: 'jump_start' },
    });
    expect(ok.details).toBeInstanceOf(BatteryDetailsDto);

    const errors = await errorsOf({
      ...base,
      serviceCode: 'BATTERY',
      details: { batteryService: 'CHARGE' },
    });
    expect(errors).toContain(
      'details.batteryService must be one of: JUMP_START, REPLACEMENT',
    );
  });

  it('TOWING drop-off must be inside Islamabad/Rawalpindi', async () => {
    const ok = await validate({
      ...base,
      serviceCode: 'TOWING',
      details: {
        dropOffAddress: 'Workshop, I-8 Markaz',
        dropOffLat: 33.6672,
        dropOffLng: 73.0768,
      },
    });
    expect(ok.details).toBeInstanceOf(TowingDetailsDto);

    // Lahore
    const errors = await errorsOf({
      ...base,
      serviceCode: 'TOWING',
      details: {
        dropOffAddress: 'Liberty Market, Lahore',
        dropOffLat: 31.51,
        dropOffLng: 74.34,
      },
    });
    expect(
      errors.some((m) => m.startsWith('details.dropOffLat must be inside')),
    ).toBe(true);
    expect(
      errors.some((m) => m.startsWith('details.dropOffLng must be inside')),
    ).toBe(true);
  });

  it('an unknown service shows the serviceCode error first', async () => {
    const errors = await errorsOf({
      ...base,
      serviceCode: 'CAR_WASH',
      details: {},
    });
    expect(errors).toEqual([
      'serviceCode must be one of: FUEL, TYRE, MECHANIC, BATTERY, TOWING',
    ]);
  });

  it('details are required', async () => {
    const errors = await errorsOf({ ...base, serviceCode: 'FUEL' });
    expect(errors).toContain(
      'details is required (its fields depend on serviceCode)',
    );
  });
});
