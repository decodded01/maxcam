import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCanvasFilterString,
  clampTargetFps,
  computeAliveLoopTransform,
  computeFrameIntervalMs,
  computeFramePtsNs,
  formatPtsTimestamp,
} from './cameraFrameFeeder';
import { INITIAL_VIRTUAL_CAMERA } from '../data/presets';

test('clampTargetFps bounds FPS between 1 and 120 and calculates interval', () => {
  assert.equal(clampTargetFps(0), 1);
  assert.equal(clampTargetFps(240), 120);
  assert.equal(clampTargetFps(59.6), 60);
  assert.equal(clampTargetFps(Number.NaN), 30);
  assert.ok(Math.abs(computeFrameIntervalMs(60) - 16.6667) < 0.01);
});

test('computeFramePtsNs produces uniform spacing for preserved and custom modes', () => {
  const f0 = computeFramePtsNs({ mode: 'preserved', frameIndex: 0, fps: 30 });
  const f30 = computeFramePtsNs({ mode: 'preserved', frameIndex: 30, fps: 30 });
  assert.equal(f0, 0n);
  // 30 frames at 30fps ≈ 1s (1_000_000_000ns)
  assert.ok(f30 >= 999_999_000n && f30 <= 1_000_001_000n);
  assert.equal(formatPtsTimestamp(f30), '00:00:01.000');

  const custom0 = computeFramePtsNs({
    mode: 'custom',
    frameIndex: 0,
    fps: 60,
    customTimestampIso: '2026-12-22T12:00:00.000Z',
  });
  const custom60 = computeFramePtsNs({
    mode: 'custom',
    frameIndex: 60,
    fps: 60,
    customTimestampIso: '2026-12-22T12:00:00.000Z',
  });
  assert.ok(custom60 - custom0 >= 999_999_000n && custom60 - custom0 <= 1_000_001_000n);
});

test('computeAliveLoopTransform stays zeroed when disabled and oscillates when enabled', () => {
  const off = computeAliveLoopTransform(1.2, false, 0, 0);
  assert.deepEqual(off, { offsetX: 0, offsetY: 0, scale: 1, rotationDeg: 0 });

  const on = computeAliveLoopTransform(1.2, true, 12, 10);
  assert.notEqual(on.offsetX, 0);
  assert.ok(on.scale > 1);
});

test('buildCanvasFilterString formats color and blur filters cleanly', () => {
  const filter = buildCanvasFilterString(INITIAL_VIRTUAL_CAMERA.color, INITIAL_VIRTUAL_CAMERA.effects);
  assert.ok(filter.includes('brightness(100%)'));
  assert.ok(filter.includes('contrast(100%)'));
  assert.ok(filter.includes('blur(0.0px)'));
});
