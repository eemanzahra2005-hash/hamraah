// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Ready-made bodies for Swagger's "Examples" drop-down (@ApiBody examples).
// Replace vehicleId with the id from GET /api/vehicles/my. Each location is
// close to seeded providers who are online, so the quote finds someone.
// One entry of the drop-down: a title and the JSON body it fills in
type BodyExamples = Record<
  string,
  { summary: string; value: Record<string, unknown> }
>;

const VEHICLE_ID = 'PASTE-YOUR-VEHICLE-ID';

export const QUOTE_EXAMPLES: BodyExamples = {
  fuel: {
    summary: 'FUEL: 3 L petrol in Blue Area (Usman, PSO Blue Area)',
    value: {
      vehicleId: VEHICLE_ID,
      serviceCode: 'FUEL',
      details: { litres: 3, fuelType: 'PETROL' },
      lat: 33.7077,
      lng: 73.0498,
    },
  },
  tyre: {
    summary: 'TYRE: puncture in F-8 (Shahid)',
    value: {
      vehicleId: VEHICLE_ID,
      serviceCode: 'TYRE',
      details: {
        tyrePosition: 'REAR_LEFT',
        tubeType: 'TUBELESS',
        problem: 'PUNCTURE',
      },
      lat: 33.7065,
      lng: 73.042,
    },
  },
  mechanic: {
    summary: 'MECHANIC: overheating at Zero Point (Bilal, Imran)',
    value: {
      vehicleId: VEHICLE_ID,
      serviceCode: 'MECHANIC',
      details: {
        problem: 'OVERHEATING',
        notes: 'Temperature needle went to red, steam from the bonnet',
      },
      lat: 33.6938,
      lng: 73.0652,
    },
  },
  battery: {
    summary: 'BATTERY: jump-start near Jinnah Avenue (Bilal)',
    value: {
      vehicleId: VEHICLE_ID,
      serviceCode: 'BATTERY',
      details: { batteryService: 'JUMP_START' },
      lat: 33.715,
      lng: 73.07,
    },
  },
  towing: {
    summary: 'TOWING: Faizabad to Capital Auto Care, I-8 (Naveed)',
    value: {
      vehicleId: VEHICLE_ID,
      serviceCode: 'TOWING',
      details: {
        dropOffAddress: 'Capital Auto Care Workshop, I-8 Markaz',
        dropOffLat: 33.6672,
        dropOffLng: 73.0768,
      },
      lat: 33.6629,
      lng: 73.0838,
    },
  },
};

// The same bodies + the written address (create a request)
const ADDRESSES: Record<string, string> = {
  fuel: 'Jinnah Avenue, near Centaurus Mall, Blue Area, Islamabad',
  tyre: 'Street 12, F-8/3, Islamabad',
  mechanic: 'Zero Point Interchange, towards Faizabad, Islamabad',
  battery: 'Parking of Jinnah Avenue offices, Blue Area, Islamabad',
  towing: 'Faizabad Interchange service road, Rawalpindi',
};

export const CREATE_EXAMPLES: BodyExamples = Object.fromEntries(
  Object.entries(QUOTE_EXAMPLES).map(([key, example]) => [
    key,
    {
      summary: example.summary,
      value: { ...example.value, address: ADDRESSES[key] },
    },
  ]),
);
