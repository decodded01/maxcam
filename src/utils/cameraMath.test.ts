import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCameraCssFilter,
  buildCameraTransform,
  formatBytes,
  formatDuration,
  frameModeToObjectFit,
  targetShortCode,
  validateStreamUrl,
} from './cameraMath';
import { INITIAL_VIRTUAL_CAMERA } from '../data/presets';

test('buildCameraCssFilter computes brightness, contrast, saturate, warmth, hue, and blur', () => {
  const base = buildCameraCssFilter(INITIAL_VIRTUAL_CAMERA.color, INITIAL_VIRTUAL_CAMERA.effects);
  assert.ok(base.includes('brightness(1.000)'));
  assert.ok(base.includes('contrast(1.000)'));
  assert.ok(base.includes('saturate(1.000)'));

  const tuned = buildCameraCssFilter(
    { ...INITIAL_VIRTUAL_CAMERA.color, brightness: 120, exposure: 10, temperature: 30, hue: 15 },
    { ...INITIAL_VIRTUAL_CAMERA.effects, blur: 2 }
  );
  assert.ok(tuned.includes('sepia('));
  assert.ok(tuned.includes('hue-rotate('));
  assert.ok(tuned.includes('blur(2.0px)'));
});

test('buildCameraTransform handles mirror, zoom, rotation, gyro sensitivity, and shake', () => {
  const t = buildCameraTransform(
    {
      ...INITIAL_VIRTUAL_CAMERA.effects,
      zoom: 150,
      rotate: 90,
      mirror: true,
      gyroMotionEnabled: true,
      gyroSensitivity: 200,
    },
    { beta: 5, gamma: -10 },
    { x: 2, y: -3 }
  );
  assert.ok(t.includes('translate(-18.0px, 7.0px)'));
  assert.ok(t.includes('rotate(90deg)'));
  assert.ok(t.includes('scale(-1.500, 1.500)'));
});

test('frameModeToObjectFit, formatBytes, formatDuration, and targetShortCode work as expected', () => {
  assert.equal(frameModeToObjectFit('fit'), 'contain');
  assert.equal(frameModeToObjectFit('stretch'), 'fill');
  assert.equal(frameModeToObjectFit('fill'), 'cover');
  assert.equal(frameModeToObjectFit('crop'), 'cover');

  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(23.4 * 1024 * 1024), '23.4 MB');

  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(75), '1:15');

  assert.equal(targetShortCode('rear'), 'R');
  assert.equal(targetShortCode('front'), 'F');
  assert.equal(targetShortCode('both'), 'B');
});

test('validateStreamUrl validates allowed streaming protocols', () => {
  assert.equal(validateStreamUrl('https://example.com/live.m3u8').ok, true);
  assert.equal(validateStreamUrl('rtsp://192.168.1.50:554/stream').ok, true);
  assert.equal(validateStreamUrl('ftp://bad.host/file').ok, false);
  assert.equal(validateStreamUrl('not-a-url').ok, false);
});
