// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { FuelType, ServiceCode } from '../common/enums';

// One line of the price breakdown shown to the customer, e.g.
// { code: 'DISTANCE', label: 'Travel 1.72 km x PKR 30/km', quantity: 1.72, unitPrice: 30, amount: 51.6 }
export type PriceLineCode =
  | 'BASE_FEE'
  | 'DISTANCE'
  | 'FUEL_DELIVERY'
  | 'TOWING_DISTANCE'
  | 'FUEL'
  | 'NIGHT_SURCHARGE';

export interface PriceLine {
  code: PriceLineCode;
  label: string;
  quantity?: number; // km or litres
  unitPrice?: number; // PKR per km or per litre (the percent for NIGHT_SURCHARGE)
  amount: number; // PKR
}

// The answer of a pricing strategy: the lines and their sum
export interface PriceQuote {
  breakdown: PriceLine[];
  total: number;
}

// Everything needed to price one job
export interface PriceInput {
  service: {
    code: ServiceCode;
    name: string;
    baseFee: number;
    perKmRate: number;
  };
  distanceKm: number; // road distance provider -> customer
  towDistanceKm?: number; // TOWING: road distance customer -> drop-off
  litres?: number; // FUEL
  fuelType?: FuelType; // FUEL
  at?: Date; // when the job is booked (night surcharge); default: now
}

// The contract every pricing strategy follows. RequestsService only knows
// this interface; the class behind it is chosen in PricingModule.
export interface PricingStrategy {
  calculate(input: PriceInput): Promise<PriceQuote>;

  // FUEL: the rider delivered a different amount (e.g. the tank was full
  // after 2.5 L). Same per-litre price as quoted, so the customer pays only
  // for what they got.
  withDeliveredLitres(quote: PriceQuote, litresDelivered: number): PriceQuote;
}
