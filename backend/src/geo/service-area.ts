// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Hamraah only works in Islamabad and Rawalpindi. This "bounding box" is a
// simple rectangle on the map that covers both cities (Margalla Hills in the
// north, Bahria Town / DHA / Rawat in the south, the airport in the west).
// A point is inside when its latitude AND its longitude are inside the ranges.
// It is used by the @IsInServiceArea() validator (JSON bodies), by
// ParseCoordinatePipe (query strings) and by GeoService.

export type Axis = 'lat' | 'lng';

export const SERVICE_AREA = {
  minLat: 33.4,
  maxLat: 33.85,
  minLng: 72.8,
  maxLng: 73.4,
} as const;

// Shown in error messages and Swagger
export const SERVICE_AREA_NAME = 'Islamabad/Rawalpindi';

// [min, max] allowed for one axis, e.g. 'lat' -> [33.4, 33.85]
export function serviceAreaRange(axis: Axis): [number, number] {
  return axis === 'lat'
    ? [SERVICE_AREA.minLat, SERVICE_AREA.maxLat]
    : [SERVICE_AREA.minLng, SERVICE_AREA.maxLng];
}

// Is this single latitude (or longitude) inside the box?
export function isInServiceAreaRange(axis: Axis, value: number): boolean {
  const [min, max] = serviceAreaRange(axis);
  return Number.isFinite(value) && value >= min && value <= max;
}

// Is the point inside the box?
export function isInServiceArea(lat: number, lng: number): boolean {
  return isInServiceAreaRange('lat', lat) && isInServiceAreaRange('lng', lng);
}

// "lat must be inside the Islamabad/Rawalpindi service area (33.4 to 33.85)"
export function serviceAreaMessage(field: string, axis: Axis): string {
  const [min, max] = serviceAreaRange(axis);
  return `${field} must be inside the ${SERVICE_AREA_NAME} service area (${min} to ${max})`;
}
