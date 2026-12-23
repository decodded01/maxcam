import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bd09ToGcj02,
  convertCoords,
  gcj02ToBd09,
  gcj02ToWgs84,
  haversineMeters,
  nudgeCoordinatesMeters,
  parseCoordinateString,
  wgs84ToGcj02,
} from './geoMath';

test('WGS-84 / GCJ-02 / BD-09 conversions round-trip accurately inside China', () => {
  const wgs = { lat: 39.9042, lng: 116.4074 }; // Beijing
  const gcj = wgs84ToGcj02(wgs.lat, wgs.lng);
  assert.ok(Math.abs(gcj.lat - wgs.lat) > 0.0005, 'GCJ-02 should shift Beijing coordinates');

  const backWgs = gcj02ToWgs84(gcj.lat, gcj.lng);
  assert.ok(Math.abs(backWgs.lat - wgs.lat) < 1e-4);
  assert.ok(Math.abs(backWgs.lng - wgs.lng) < 1e-4);

  const bd = gcj02ToBd09(gcj.lat, gcj.lng);
  const backGcj = bd09ToGcj02(bd.lat, bd.lng);
  assert.ok(Math.abs(backGcj.lat - gcj.lat) < 1e-4);
  assert.ok(Math.abs(backGcj.lng - gcj.lng) < 1e-4);

  const fullBack = convertCoords(
    convertCoords(wgs.lat, wgs.lng, 'WGS84', 'BD09').lat,
    convertCoords(wgs.lat, wgs.lng, 'WGS84', 'BD09').lng,
    'BD09',
    'WGS84'
  );
  assert.ok(Math.abs(fullBack.lat - wgs.lat) < 2e-4);
  assert.ok(Math.abs(fullBack.lng - wgs.lng) < 2e-4);
});

test('WGS-84 to GCJ-02 is identity outside China', () => {
  const mv = { lat: 37.422065, lng: -122.08409 };
  const out = wgs84ToGcj02(mv.lat, mv.lng);
  assert.equal(out.lat, mv.lat);
  assert.equal(out.lng, mv.lng);
});

test('parseCoordinateString parses valid lat/lng pairs and rejects invalid input', () => {
  const parsed = parseCoordinateString('37.422065, -122.08409');
  assert.deepEqual(parsed, { lat: 37.422065, lng: -122.08409 });

  const spaces = parseCoordinateString('-7.7956 110.3695');
  assert.deepEqual(spaces, { lat: -7.7956, lng: 110.3695 });

  assert.equal(parseCoordinateString('999, 200'), null);
  assert.equal(parseCoordinateString('not coordinates'), null);
});

test('nudgeCoordinatesMeters moves coordinate by expected distance', () => {
  const start = { lat: 37.422065, lng: -122.08409 };
  const movedNorth = nudgeCoordinatesMeters(start.lat, start.lng, 100, 0);
  const distN = haversineMeters(start, movedNorth);
  assert.ok(Math.abs(distN - 100) < 1.5, `Expected ~100m, got ${distN}`);

  const movedEast = nudgeCoordinatesMeters(start.lat, start.lng, 0, 50);
  const distE = haversineMeters(start, movedEast);
  assert.ok(Math.abs(distE - 50) < 1.5, `Expected ~50m, got ${distE}`);
});
