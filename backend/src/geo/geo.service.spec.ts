// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Unit tests for GeoService: pure maths, so no database and no mocks needed.
import { GeoService } from './geo.service';

describe('GeoService', () => {
  const geo = new GeoService();

  // Real places from the seed data
  const psoBlueArea = { lat: 33.7108, lng: 73.0612 };
  const saddarMotors = { lat: 33.5972, lng: 73.0538 };
  const lahore = { lat: 31.5204, lng: 74.3587 };

  describe('distanceKm (Haversine)', () => {
    it('is 0 for the same point', () => {
      expect(geo.distanceKm(psoBlueArea, psoBlueArea)).toBe(0);
    });

    it('gives about 111.19 km for one degree of latitude', () => {
      // 2 * pi * 6371 / 360 = 111.19 km
      expect(
        geo.distanceKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 }),
      ).toBeCloseTo(111.19, 2);
    });

    it('gives about 12.65 km from Blue Area (Islamabad) to Saddar (Rawalpindi)', () => {
      expect(geo.distanceKm(psoBlueArea, saddarMotors)).toBeCloseTo(12.65, 2);
    });

    it('gives about 272 km from Islamabad to Lahore', () => {
      expect(geo.distanceKm(psoBlueArea, lahore)).toBeCloseTo(272.19, 1);
    });

    it('is the same in both directions', () => {
      expect(geo.distanceKm(saddarMotors, psoBlueArea)).toBeCloseTo(
        geo.distanceKm(psoBlueArea, saddarMotors),
        10,
      );
    });
  });

  describe('isInServiceArea', () => {
    it('accepts points in Islamabad and Rawalpindi', () => {
      expect(geo.isInServiceArea(psoBlueArea)).toBe(true);
      expect(geo.isInServiceArea(saddarMotors)).toBe(true);
      expect(geo.isInServiceArea({ lat: 33.5238, lng: 73.0962 })).toBe(true); // Bahria Town
    });

    it('refuses points outside the twin cities', () => {
      expect(geo.isInServiceArea(lahore)).toBe(false);
      expect(geo.isInServiceArea({ lat: 33.9078, lng: 73.3943 })).toBe(false); // Murree
      expect(geo.isInServiceArea({ lat: 0, lng: 0 })).toBe(false);
    });
  });

  describe('sortByDistance', () => {
    // Three seeded providers around Blue Area, given in the WRONG order
    const providers = [
      { name: 'Imran (I-8)', lat: 33.6689, lng: 73.0752 }, // ~4.84 km
      { name: 'Bilal (Blue Area)', lat: 33.7079, lng: 73.0541 }, // ~0.73 km
      { name: 'Usman (Blue Area)', lat: 33.7121, lng: 73.0583 }, // ~0.30 km
    ];
    const pointOf = (p: { lat: number; lng: number }) => p;

    it('sorts nearest first and adds distanceKm', () => {
      const result = geo.sortByDistance(psoBlueArea, providers, pointOf);
      expect(result.map((r) => r.item.name)).toEqual([
        'Usman (Blue Area)',
        'Bilal (Blue Area)',
        'Imran (I-8)',
      ]);
      expect(result[0].distanceKm).toBeCloseTo(0.3, 1);
    });

    it('drops items farther than the radius', () => {
      const result = geo.sortByDistance(psoBlueArea, providers, pointOf, 1);
      expect(result.map((r) => r.item.name)).toEqual([
        'Usman (Blue Area)',
        'Bilal (Blue Area)',
      ]);
    });

    it('returns an empty list when nobody is close enough', () => {
      expect(geo.sortByDistance(lahore, providers, pointOf, 50)).toEqual([]);
    });
  });
});
