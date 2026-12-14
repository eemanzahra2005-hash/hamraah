// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import {
  BadRequestException,
  Injectable,
  type ArgumentMetadata,
  type PipeTransform,
} from '@nestjs/common';
import {
  isInServiceAreaRange,
  serviceAreaMessage,
  type Axis,
} from './service-area';

// Custom pipe for a latitude or longitude in the query string:
//   @Query('lat', new ParseCoordinatePipe('lat')) lat: number
// Query strings are always text ("33.71"), so the pipe:
//   1. refuses a missing value      -> 400 "lat is required"
//   2. turns the text into a number -> 400 "lat must be a number" if it is not
//   3. checks the twin-cities box   -> 400 if the point is outside
// and the controller receives a real number.
@Injectable()
export class ParseCoordinatePipe implements PipeTransform<unknown, number> {
  constructor(private readonly axis: Axis) {}

  transform(value: unknown, metadata: ArgumentMetadata): number {
    const field = metadata.data ?? this.axis; // name of the query parameter

    if (value === undefined || value === null || value === '') {
      throw new BadRequestException(`${field} is required`);
    }

    // The global ValidationPipe may already have turned "33.71" into 33.71
    // (or "abc" into NaN), so both strings and numbers are accepted here.
    const number = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(number)) {
      throw new BadRequestException(
        `${field} must be a number, e.g. ${this.axis === 'lat' ? '33.7108' : '73.0612'}`,
      );
    }

    if (!isInServiceAreaRange(this.axis, number)) {
      throw new BadRequestException(serviceAreaMessage(field, this.axis));
    }
    return number;
  }
}
