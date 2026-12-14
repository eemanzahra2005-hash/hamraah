// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Unit tests for the custom ParseCoordinatePipe (query string -> number)
import { ArgumentMetadata, BadRequestException } from '@nestjs/common';
import { ParseCoordinatePipe } from './parse-coordinate.pipe';

describe('ParseCoordinatePipe', () => {
  const latPipe = new ParseCoordinatePipe('lat');
  const lngPipe = new ParseCoordinatePipe('lng');
  const latMeta: ArgumentMetadata = { type: 'query', data: 'lat' };
  const lngMeta: ArgumentMetadata = { type: 'query', data: 'lng' };

  it('turns a query string into a number', () => {
    expect(latPipe.transform('33.7108', latMeta)).toBe(33.7108);
    expect(lngPipe.transform('73.0612', lngMeta)).toBe(73.0612);
  });

  it('also accepts a value that is already a number', () => {
    expect(latPipe.transform(33.6, latMeta)).toBe(33.6);
  });

  it('refuses a missing value with 400 "lat is required"', () => {
    expect(() => latPipe.transform(undefined, latMeta)).toThrow(
      'lat is required',
    );
    expect(() => latPipe.transform('', latMeta)).toThrow(BadRequestException);
  });

  it('refuses text that is not a number', () => {
    expect(() => latPipe.transform('abc', latMeta)).toThrow(
      'lat must be a number',
    );
    expect(() => lngPipe.transform(Number.NaN, lngMeta)).toThrow(
      'lng must be a number',
    );
  });

  it('refuses a point outside Islamabad/Rawalpindi', () => {
    // Lahore
    expect(() => latPipe.transform('31.5204', latMeta)).toThrow(
      'lat must be inside the Islamabad/Rawalpindi service area',
    );
    expect(() => lngPipe.transform('74.3587', lngMeta)).toThrow(
      BadRequestException,
    );
  });
});
