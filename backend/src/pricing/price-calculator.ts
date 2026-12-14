// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// The pricing maths as PURE functions: numbers in, numbers out, no database.
// StandardPricingStrategy loads the rates from the settings table and calls
// priceFromRates(); the unit tests call these functions directly.
import { FuelType, ServiceCode } from '../common/enums';
import { PKT_UTC_OFFSET_HOURS } from './pricing.constants';
import {
  PriceInput,
  PriceLine,
  PriceQuote,
} from './pricing-strategy.interface';

// The admin-editable numbers from the settings table
export interface PricingRates {
  fuelPricePerLitre: Record<FuelType, number>;
  deliveryFeePerKm: number;
  nightSurchargePercent: number;
  nightStartHour: number; // 22 = 10 pm
  nightEndHour: number; // 6 = 6 am
}

// Money and distances are kept to 2 decimals (paisa / 10 m)
export const round2 = (value: number) => Math.round(value * 100) / 100;

const FUEL_NAMES: Record<FuelType, string> = {
  [FuelType.PETROL]: 'petrol',
  [FuelType.HIGH_OCTANE]: 'high-octane',
  [FuelType.DIESEL]: 'diesel',
};

// Hour of the day in Pakistan (0-23), e.g. 18:30 UTC -> 23
export function pakistanHour(date: Date): number {
  return (date.getUTCHours() + PKT_UTC_OFFSET_HOURS) % 24;
}

// Is this hour inside the night window? The window can wrap around
// midnight: 22 -> 6 means 22, 23, 0, 1 ... 5 (6 itself is day again).
export function isNightHour(hour: number, start: number, end: number) {
  if (start === end) return false; // no night window
  return start > end
    ? hour >= start || hour < end // wraps midnight (22 -> 6)
    : hour >= start && hour < end; // same day (e.g. 1 -> 5)
}

export function sumLines(lines: PriceLine[]): number {
  return round2(lines.reduce((total, line) => total + line.amount, 0));
}

// Price = base fee
//       + distance x perKmRate
//       + distance x DELIVERY_FEE_PER_KM          (FUEL only)
//       + tow distance x perKmRate                (TOWING only)
//       + litres x fuel price of that fuel type   (FUEL only)
//       + night surcharge % of the SERVICE part   (between the night hours)
// The fuel itself is sold at the regulated pump price, so the night
// surcharge is worked out BEFORE the fuel line is added.
export function priceFromRates(
  input: PriceInput,
  rates: PricingRates,
): PriceQuote {
  const { service } = input;
  const km = round2(input.distanceKm);

  const lines: PriceLine[] = [
    {
      code: 'BASE_FEE',
      label: `${service.name} call-out fee`,
      amount: round2(service.baseFee),
    },
    {
      code: 'DISTANCE',
      label: `Travel ${km} km x PKR ${service.perKmRate}/km`,
      quantity: km,
      unitPrice: service.perKmRate,
      amount: round2(km * service.perKmRate),
    },
  ];

  if (service.code === ServiceCode.FUEL) {
    lines.push({
      code: 'FUEL_DELIVERY',
      label: `Fuel delivery ${km} km x PKR ${rates.deliveryFeePerKm}/km`,
      quantity: km,
      unitPrice: rates.deliveryFeePerKm,
      amount: round2(km * rates.deliveryFeePerKm),
    });
  }

  if (service.code === ServiceCode.TOWING && input.towDistanceKm) {
    const towKm = round2(input.towDistanceKm);
    lines.push({
      code: 'TOWING_DISTANCE',
      label: `Towing ${towKm} km x PKR ${service.perKmRate}/km`,
      quantity: towKm,
      unitPrice: service.perKmRate,
      amount: round2(towKm * service.perKmRate),
    });
  }

  // Night surcharge on the service part (everything above, not the fuel)
  const servicePart = sumLines(lines);
  const hour = pakistanHour(input.at ?? new Date());
  const isNight = isNightHour(hour, rates.nightStartHour, rates.nightEndHour);

  if (service.code === ServiceCode.FUEL) {
    const { litres, fuelType } = input;
    if (litres === undefined || fuelType === undefined) {
      // The DTO makes both required, so this means a bug in our code
      throw new Error('A FUEL price needs litres and fuelType');
    }
    const pricePerLitre = rates.fuelPricePerLitre[fuelType];
    lines.push({
      code: 'FUEL',
      label: `${litres} L ${FUEL_NAMES[fuelType]} x PKR ${pricePerLitre}/L`,
      quantity: litres,
      unitPrice: pricePerLitre,
      amount: round2(litres * pricePerLitre),
    });
  }

  if (isNight && rates.nightSurchargePercent > 0) {
    const percent = rates.nightSurchargePercent;
    lines.push({
      code: 'NIGHT_SURCHARGE',
      label: `Night surcharge ${percent}% of the service fee (${rates.nightStartHour}:00-${rates.nightEndHour}:00)`,
      unitPrice: percent,
      amount: round2((servicePart * percent) / 100),
    });
  }

  return { breakdown: lines, total: sumLines(lines) };
}

// FUEL at COMPLETED: replace the FUEL line with the litres really delivered,
// at the SAME per-litre price as the quote (a price change at the pump after
// booking does not change what this customer pays). Other lines stay.
export function withDeliveredLitres(
  quote: PriceQuote,
  litresDelivered: number,
): PriceQuote {
  const breakdown = quote.breakdown.map((line) => {
    if (line.code !== 'FUEL' || line.unitPrice === undefined) return line;
    const pricePerLitre = line.unitPrice;
    return {
      ...line,
      // "3 L petrol x PKR 265.45/L" -> "2.5 L petrol x PKR 265.45/L (delivered)"
      label: `${line.label.replace(/^[\d.]+ L/, `${litresDelivered} L`)} (delivered)`,
      quantity: litresDelivered,
      amount: round2(litresDelivered * pricePerLitre),
    };
  });
  return { breakdown, total: sumLines(breakdown) };
}
