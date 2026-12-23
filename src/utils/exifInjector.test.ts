import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decimalToDms,
  injectExifIntoJpeg,
  readExifFromJpeg,
  type ExifMetadataInput,
} from './exifInjector';

// Minimal valid JPEG skeleton (SOI + APP0 + SOS + dummy entropy + EOI)
const MINIMAL_JPEG = new Uint8Array([
  0xff, 0xd8, // SOI
  0xff, 0xe0, 0x00, 0x10, // APP0 JFIF
  0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
  0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, // SOS
  0x7f, 0x00,
  0xff, 0xd9, // EOI
]);

const SAMPLE_META: ExifMetadataInput = {
  make: 'Google',
  model: 'Pixel 10 Pro XL',
  software: 'Android 16 BP3A.250905.014',
  artist: 'MaxCam Studio',
  copyright: '2026 MaxCam',
  orientation: 1,
  dateTimeOriginal: '2026:12:22 14:30:05',
  exposureTimeSec: 1 / 125,
  fNumber: 1.68,
  iso: 200,
  focalLengthMm: 6.9,
  focalLength35mm: 24,
  exposureBiasEv: 0,
  flash: 0,
  whiteBalance: 0,
  width: 4080,
  height: 3072,
  lensMake: 'Google',
  lensModel: 'Pixel 10 Pro XL back camera 6.9mm f/1.68',
  gpsEnabled: true,
  latitude: -6.2088,
  longitude: 106.8456,
  altitudeMeters: 18.5,
};

test('decimalToDms converts coordinates accurately', () => {
  const [d, m, s] = decimalToDms(48.8566);
  assert.equal(d, 48);
  assert.equal(m, 51);
  assert.ok(Math.abs(s - 23.76) < 0.05);
});

test('injectExifIntoJpeg writes APP1 EXIF & GPS segment that round-trips cleanly', () => {
  const injected = injectExifIntoJpeg(MINIMAL_JPEG, SAMPLE_META);
  assert.equal(injected[0], 0xff);
  assert.equal(injected[1], 0xd8);
  assert.equal(injected[injected.length - 2], 0xff);
  assert.equal(injected[injected.length - 1], 0xd9);

  const parsed = readExifFromJpeg(injected);
  assert.equal(parsed.hasExifSegment, true);
  assert.equal(parsed.make, 'Google');
  assert.equal(parsed.model, 'Pixel 10 Pro XL');
  assert.equal(parsed.software, 'Android 16 BP3A.250905.014');
  assert.equal(parsed.artist, 'MaxCam Studio');
  assert.equal(parsed.dateTimeOriginal, '2026:12:22 14:30:05');
  assert.equal(parsed.exposureTime, '1/125s');
  assert.equal(parsed.iso, 200);
  assert.equal(parsed.focalLength35mm, 24);
  assert.equal(parsed.lensModel, 'Pixel 10 Pro XL back camera 6.9mm f/1.68');
  assert.equal(parsed.width, 4080);
  assert.equal(parsed.height, 3072);
  assert.ok(Math.abs((parsed.fNumber ?? 0) - 1.68) < 0.02);
  assert.ok(Math.abs((parsed.latitude ?? 0) - -6.2088) < 0.0005);
  assert.ok(Math.abs((parsed.longitude ?? 0) - 106.8456) < 0.0005);
  assert.ok(Math.abs((parsed.altitudeMeters ?? 0) - 18.5) < 0.05);
  assert.equal(parsed.gpsDateStamp, '2026:12:22');
});

test('injectExifIntoJpeg replaces existing EXIF segment without duplicating', () => {
  const first = injectExifIntoJpeg(MINIMAL_JPEG, SAMPLE_META);
  const second = injectExifIntoJpeg(first, { ...SAMPLE_META, model: 'SM-S938B', make: 'samsung' });
  const parsed = readExifFromJpeg(second);
  assert.equal(parsed.make, 'samsung');
  assert.equal(parsed.model, 'SM-S938B');
  // Size should stay compact (not double)
  assert.ok(second.length < first.length + 64);
});

test('injectExifIntoJpeg rejects non-JPEG bytes', () => {
  assert.throws(() => injectExifIntoJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), SAMPLE_META));
});
