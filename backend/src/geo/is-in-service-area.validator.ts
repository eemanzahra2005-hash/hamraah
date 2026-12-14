// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { registerDecorator, ValidationOptions } from 'class-validator';
import { Axis, isInServiceAreaRange, serviceAreaMessage } from './service-area';

// Custom class-validator decorator for DTO fields:
//   @IsInServiceArea('lat') lat: number;
//   @IsInServiceArea('lng') lng: number;
// The global ValidationPipe runs it like any built-in rule (@IsEmail...),
// so a pin in Lahore is refused with 400 before the controller runs.
export function IsInServiceArea(
  axis: Axis,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isInServiceArea',
      target: object.constructor,
      propertyName,
      constraints: [axis],
      options: validationOptions,
      validator: {
        validate(value: unknown) {
          return typeof value === 'number' && isInServiceAreaRange(axis, value);
        },
        defaultMessage() {
          return serviceAreaMessage(propertyName, axis);
        },
      },
    });
  };
}
