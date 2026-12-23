import type { CoordSystem } from '../types/copg';

const PI = Math.PI;
const X_PI = (PI * 3000.0) / 180.0;
const EARTH_A = 6378245.0;
const EARTH_EE = 0.00669342162296594323;

function outOfChina(lat: number, lng: number): boolean {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271;
}

function transformLat(x: number, y: number): number {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320.0 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0;
  return ret;
}

function transformLng(x: number, y: number): number {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0;
  return ret;
}

export function wgs84ToGcj02(lat: number, lng: number): { lat: number; lng: number } {
  if (outOfChina(lat, lng)) return { lat, lng };
  let dLat = transformLat(lng - 105.0, lat - 35.0);
  let dLng = transformLng(lng - 105.0, lat - 35.0);
  const radLat = (lat / 180.0) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EARTH_EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((EARTH_A * (1 - EARTH_EE)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180.0) / ((EARTH_A / sqrtMagic) * Math.cos(radLat) * PI);
  return { lat: lat + dLat, lng: lng + dLng };
}

export function gcj02ToWgs84(lat: number, lng: number): { lat: number; lng: number } {
  if (outOfChina(lat, lng)) return { lat, lng };
  const shifted = wgs84ToGcj02(lat, lng);
  return { lat: lat * 2 - shifted.lat, lng: lng * 2 - shifted.lng };
}

export function gcj02ToBd09(lat: number, lng: number): { lat: number; lng: number } {
  const z = Math.sqrt(lng * lng + lat * lat) + 0.00002 * Math.sin(lat * X_PI);
  const theta = Math.atan2(lat, lng) + 0.000003 * Math.cos(lng * X_PI);
  return {
    lng: z * Math.cos(theta) + 0.0065,
    lat: z * Math.sin(theta) + 0.006,
  };
}

export function bd09ToGcj02(lat: number, lng: number): { lat: number; lng: number } {
  const x = lng - 0.0065;
  const y = lat - 0.006;
  const z = Math.sqrt(x * x + y * y) - 0.00002 * Math.sin(y * X_PI);
  const theta = Math.atan2(y, x) - 0.000003 * Math.cos(x * X_PI);
  return {
    lng: z * Math.cos(theta),
    lat: z * Math.sin(theta),
  };
}

export function convertCoords(
  lat: number,
  lng: number,
  from: CoordSystem,
  to: CoordSystem
): { lat: number; lng: number } {
  if (from === to) return { lat, lng };
  let wgs = { lat, lng };
  if (from === 'GCJ02') wgs = gcj02ToWgs84(lat, lng);
  else if (from === 'BD09') {
    const gcj = bd09ToGcj02(lat, lng);
    wgs = gcj02ToWgs84(gcj.lat, gcj.lng);
  }
  if (to === 'WGS84') return wgs;
  const gcjOut = wgs84ToGcj02(wgs.lat, wgs.lng);
  if (to === 'GCJ02') return gcjOut;
  return gcj02ToBd09(gcjOut.lat, gcjOut.lng);
}

/** Parse pasted coordinates like "37.4220, -122.0841" or "37.4220 -122.0841" */
export function parseCoordinateString(raw: string): { lat: number; lng: number } | null {
  const cleaned = raw.trim().replace(/[()[\]]/g, '');
  const parts = cleaned.split(/[,\s]+/).filter(Boolean);
  if (parts.length !== 2) return null;
  const lat = Number(parts[0]);
  const lng = Number(parts[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

/** Apply a directional joystick step in meters (north/east) to WGS-84 coordinates */
export function nudgeCoordinatesMeters(
  lat: number,
  lng: number,
  northMeters: number,
  eastMeters: number
): { lat: number; lng: number } {
  const dLat = northMeters / 111320;
  const cosLat = Math.max(0.05, Math.cos((lat * PI) / 180));
  const dLng = eastMeters / (111320 * cosLat);
  const nextLat = Math.max(-89.9, Math.min(89.9, lat + dLat));
  let nextLng = lng + dLng;
  if (nextLng > 180) nextLng -= 360;
  if (nextLng < -180) nextLng += 360;
  return { lat: Number(nextLat.toFixed(6)), lng: Number(nextLng.toFixed(6)) };
}

export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * PI) / 180;
  const dLng = ((b.lng - a.lng) * PI) / 180;
  const lat1 = (a.lat * PI) / 180;
  const lat2 = (b.lat * PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
