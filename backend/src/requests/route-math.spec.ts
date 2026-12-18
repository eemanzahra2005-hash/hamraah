// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Day 9 unit tests: the geometry of live tracking (plain functions).
import { haversineKm } from '../geo/geo.service';
import type { LatLngTuple } from '../routing/routing-service.interface';
import {
  bearingDegrees,
  cumulativeKm,
  pathLengthKm,
  pointAlong,
  progressOnPath,
  samplePath,
} from './route-math';

// A small L-shaped route in Islamabad: 0.01° north (~1.11 km), then
// 0.01° east (~0.93 km)
const A: LatLngTuple = [33.7, 73.05];
const B: LatLngTuple = [33.71, 73.05];
const C: LatLngTuple = [33.71, 73.06];
const route: LatLngTuple[] = [A, B, C];
const point = ([lat, lng]: LatLngTuple) => ({ lat, lng });
const AB = haversineKm(point(A), point(B));
const BC = haversineKm(point(B), point(C));

describe('route-math', () => {
  describe('cumulativeKm / pathLengthKm', () => {
    it('adds up the Haversine length of every segment', () => {
      const along = cumulativeKm(route);
      expect(along).toHaveLength(3);
      expect(along[0]).toBe(0);
      expect(along[1]).toBeCloseTo(AB, 6);
      expect(along[2]).toBeCloseTo(AB + BC, 6);
      expect(pathLengthKm(route)).toBeCloseTo(2.04, 2); // 1.11 + 0.93
    });

    it('is 0 for an empty route or a single point', () => {
      expect(pathLengthKm([])).toBe(0);
      expect(pathLengthKm([A])).toBe(0);
    });
  });

  describe('bearingDegrees', () => {
    it('0 = north, 90 = east, 180 = south, 270 = west', () => {
      expect(bearingDegrees(point(A), point(B))).toBe(0);
      expect(bearingDegrees(point(B), point(C))).toBe(90);
      expect(bearingDegrees(point(B), point(A))).toBe(180);
      expect(bearingDegrees(point(C), point(B))).toBe(270);
    });

    it('a diagonal is in between (north-east)', () => {
      const heading = bearingDegrees(point(A), point(C));
      expect(heading).toBeGreaterThan(0);
      expect(heading).toBeLessThan(90);
    });
  });

  describe('progressOnPath', () => {
    it('a point ON the first segment: index 0, half-way, not off the route', () => {
      const progress = progressOnPath(route, { lat: 33.705, lng: 73.05 });
      expect(progress?.index).toBe(0);
      expect(progress?.alongKm).toBeCloseTo(AB / 2, 2);
      expect(progress?.offRouteKm).toBeLessThan(0.001);
    });

    it('a point on the second segment: index 1, past the corner', () => {
      const progress = progressOnPath(route, { lat: 33.71, lng: 73.055 });
      expect(progress?.index).toBe(1);
      expect(progress?.alongKm).toBeCloseTo(AB + BC / 2, 2);
    });

    it('a point 200 m beside the road is 0.2 km off the route', () => {
      // 0.0018° of latitude is ~200 m; the point is west of segment A-B
      const westOfRoad = { lat: 33.705, lng: 73.05 - 0.2 / 92.6 };
      const progress = progressOnPath(route, westOfRoad);
      expect(progress?.index).toBe(0);
      expect(progress?.offRouteKm).toBeCloseTo(0.2, 2);
    });

    it('before the start: the closest spot is the start itself', () => {
      const progress = progressOnPath(route, { lat: 33.69, lng: 73.05 });
      expect(progress?.alongKm).toBe(0);
      expect(progress?.offRouteKm).toBeCloseTo(AB, 2);
    });

    it('null for an empty route', () => {
      expect(progressOnPath([], point(A))).toBeNull();
    });
  });

  describe('pointAlong', () => {
    it('0 km = the start, the full length = the end', () => {
      expect(pointAlong(route, 0)).toEqual({
        lat: 33.7,
        lng: 73.05,
        heading: 0,
      });
      expect(pointAlong(route, AB + BC)).toMatchObject({
        lat: 33.71,
        lng: 73.06,
        heading: 90,
      });
    });

    it('half of the first segment = its middle, heading north', () => {
      expect(pointAlong(route, AB / 2)).toEqual({
        lat: 33.705,
        lng: 73.05,
        heading: 0,
      });
    });

    it('past the end (or before the start) stays on the route', () => {
      expect(pointAlong(route, 99)).toMatchObject({ lat: 33.71, lng: 73.06 });
      expect(pointAlong(route, -1)).toMatchObject({ lat: 33.7, lng: 73.05 });
    });

    it('skips repeated points (zero-length segments)', () => {
      expect(pointAlong([A, A, B], AB / 2)).toMatchObject({
        lat: 33.705,
        heading: 0,
      });
    });

    it('a one-point route has no heading', () => {
      expect(pointAlong([A], 1)).toEqual({
        lat: 33.7,
        lng: 73.05,
        heading: null,
      });
    });
  });

  describe('samplePath (the demo drive)', () => {
    it('gives evenly spaced points and ends exactly at the customer', () => {
      const points = samplePath(route, 4);
      expect(points).toHaveLength(4);
      expect(points[3]).toMatchObject({ lat: 33.71, lng: 73.06 });

      // every step is a quarter of the route (measured along the road)
      const along = points.map((p) => progressOnPath(route, p)?.alongKm ?? 0);
      const quarter = (AB + BC) / 4;
      along.forEach((km, i) => expect(km).toBeCloseTo(quarter * (i + 1), 2));
    });

    it('turns at the corner: north first, then east', () => {
      const headings = samplePath(route, 4).map((p) => p.heading);
      expect(headings[0]).toBe(0);
      expect(headings[3]).toBe(90);
    });
  });
});
