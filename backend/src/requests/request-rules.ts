// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 4: detail rules that need the customer's VEHICLE from the database,
// so a DTO cannot check them alone. Plain function, unit tested.
import { BadRequestException } from '@nestjs/common';
import { ServiceCode, TyrePosition, VehicleType } from '../common/enums';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { RequestDetails } from './entities/service-request.entity';

const BIKE_TYRES = [TyrePosition.FRONT, TyrePosition.REAR];
const CAR_TYRES = [
  TyrePosition.FRONT_LEFT,
  TyrePosition.FRONT_RIGHT,
  TyrePosition.REAR_LEFT,
  TyrePosition.REAR_RIGHT,
];

type VehicleInfo = Pick<Vehicle, 'plateNumber'> & {
  spec: Pick<
    Vehicle['spec'],
    'type' | 'make' | 'model' | 'fuelType' | 'tankCapacity'
  >;
};

export function assertDetailsFitVehicle(
  serviceCode: ServiceCode,
  details: RequestDetails,
  vehicle: VehicleInfo,
): void {
  const { spec } = vehicle;
  const name = `${spec.make} ${spec.model} (${vehicle.plateNumber})`;

  if (serviceCode === ServiceCode.FUEL) {
    // Diesel in a petrol engine damages it: the fuel must match the vehicle
    if (details.fuelType !== spec.fuelType) {
      throw new BadRequestException(
        `Your ${name} uses ${spec.fuelType}, not ${details.fuelType}`,
      );
    }
    // A Honda CD 70 holds 8.5 L, so 10 L cannot be delivered
    if ((details.litres ?? 0) > spec.tankCapacity) {
      throw new BadRequestException(
        `The tank of a ${spec.make} ${spec.model} holds ${spec.tankCapacity} L, so ask for at most ${spec.tankCapacity} L`,
      );
    }
  }

  if (serviceCode === ServiceCode.TYRE) {
    const allowed = spec.type === VehicleType.BIKE ? BIKE_TYRES : CAR_TYRES;
    if (!allowed.includes(details.tyrePosition as TyrePosition)) {
      throw new BadRequestException(
        `tyrePosition for a ${spec.type.toLowerCase()} must be one of: ${allowed.join(', ')}`,
      );
    }
  }
}
