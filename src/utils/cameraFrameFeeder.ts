import type { CameraColorSettings, CameraEffectsSettings } from '../types/copg';

export type TimestampMode = 'realtime' | 'preserved' | 'custom';

export function clampTargetFps(fps: number): number {
  if (!Number.isFinite(fps)) return 30;
  return Math.max(1, Math.min(120, Math.round(fps)));
}

export function computeFrameIntervalMs(fps: number): number {
  const clamped = clampTargetFps(fps);
  return 1000 / clamped;
}

/**
 * Computes nanosecond presentation timestamp (PTS) matching Android Camera2 SENSOR_TIMESTAMP.
 * - realtime: uses monotonic/current clock offset from stream start
 * - preserved: advances strictly by frameIndex / fps so every frame has uniform CFR spacing
 * - custom: anchors to customTimestampIso epoch + frame delta
 */
export function computeFramePtsNs(params: {
  mode: TimestampMode;
  frameIndex: number;
  fps: number;
  nowMs?: number;
  customTimestampIso?: string;
}): bigint {
  const fps = clampTargetFps(params.fps);
  const safeIndex = Math.max(0, Math.floor(params.frameIndex));
  const deltaNs = (BigInt(safeIndex) * 1_000_000_000n) / BigInt(fps);

  if (params.mode === 'preserved') {
    return deltaNs;
  }

  if (params.mode === 'custom' && params.customTimestampIso) {
    const parsedMs = Date.parse(params.customTimestampIso);
    if (Number.isFinite(parsedMs)) {
      return BigInt(Math.max(0, Math.round(parsedMs))) * 1_000_000n + deltaNs;
    }
  }

  const nowMs = params.nowMs ?? Date.now();
  return BigInt(Math.max(0, Math.round(nowMs))) * 1_000_000n;
}

export function formatPtsTimestamp(ptsNs: bigint): string {
  const totalMs = Number(ptsNs / 1_000_000n);
  if (!Number.isFinite(totalMs) || totalMs < 0) return '00:00:00.000';
  if (totalMs > 946_684_800_000) {
    // Epoch-based wall clock timestamp
    const d = new Date(totalMs);
    const pad = (n: number, len = 2) => String(n).padStart(len, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
  }
  const hrs = Math.floor(totalMs / 3_600_000);
  const mins = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = Math.floor(totalMs % 1000);
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)}.${pad(ms, 3)}`;
}

export function computeAliveLoopTransform(
  phaseRad: number,
  enabled: boolean,
  shakeStrength = 0,
  motionStrength = 0
): { offsetX: number; offsetY: number; scale: number; rotationDeg: number } {
  if (!enabled && shakeStrength <= 0 && motionStrength <= 0) {
    return { offsetX: 0, offsetY: 0, scale: 1, rotationDeg: 0 };
  }
  const amp = enabled ? Math.max(1.2, (shakeStrength + motionStrength) * 0.08) : (shakeStrength + motionStrength) * 0.08;
  const offsetX = Number((Math.sin(phaseRad * 1.3) * amp).toFixed(2));
  const offsetY = Number((Math.cos(phaseRad * 0.9) * amp * 0.8).toFixed(2));
  const scale = enabled ? Number((1.015 + Math.sin(phaseRad * 0.7) * 0.008).toFixed(4)) : 1;
  const rotationDeg = Number((Math.sin(phaseRad * 0.5) * (amp * 0.15)).toFixed(3));
  return { offsetX, offsetY, scale, rotationDeg };
}

export function buildCanvasFilterString(color: CameraColorSettings, effects: CameraEffectsSettings): string {
  const bright = Math.max(20, color.brightness + color.exposure * 0.6);
  const contrast = Math.max(20, color.contrast);
  const saturate = Math.max(0, color.saturation);
  const hue = color.hue + color.tint * 0.35 + color.temperature * 0.15;
  const blur = Math.max(0, effects.blur);
  return `brightness(${bright}%) contrast(${contrast}%) saturate(${saturate}%) hue-rotate(${hue.toFixed(1)}deg) blur(${blur.toFixed(1)}px)`;
}

export interface CanvasDrawSource {
  width: number;
  height: number;
}

export function drawMediaFrameToCanvas(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource & CanvasDrawSource,
  targetW: number,
  targetH: number,
  options: {
    color: CameraColorSettings;
    effects: CameraEffectsSettings;
    loopStaticMotion: boolean;
    phaseRad: number;
    frameIndex: number;
    ptsText: string;
    targetPkg: string;
    fps: number;
  }
): void {
  const { color, effects, loopStaticMotion, phaseRad } = options;
  ctx.save();
  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, targetW, targetH);

  const srcW = source.width || targetW;
  const srcH = source.height || targetH;
  const srcRatio = srcW / srcH;
  const dstRatio = targetW / targetH;

  let drawW = targetW;
  let drawH = targetH;
  if (effects.frameMode === 'fit') {
    if (srcRatio > dstRatio) {
      drawW = targetW;
      drawH = targetW / srcRatio;
    } else {
      drawH = targetH;
      drawW = targetH * srcRatio;
    }
  } else if (effects.frameMode === 'fill' || effects.frameMode === 'crop') {
    if (srcRatio > dstRatio) {
      drawH = targetH;
      drawW = targetH * srcRatio;
    } else {
      drawW = targetW;
      drawH = targetW / srcRatio;
    }
  }

  const loopDelta = computeAliveLoopTransform(phaseRad, loopStaticMotion, effects.shake, effects.motion);
  const zoomScale = (effects.zoom / 100) * loopDelta.scale;

  ctx.filter = buildCanvasFilterString(color, effects);
  ctx.translate(
    targetW / 2 + (effects.panX / 100) * targetW * 0.25 + loopDelta.offsetX,
    targetH / 2 + (effects.panY / 100) * targetH * 0.25 + loopDelta.offsetY
  );
  if (effects.mirror) ctx.scale(-1, 1);
  ctx.rotate(((effects.rotate + loopDelta.rotationDeg) * Math.PI) / 180);
  ctx.scale(zoomScale, zoomScale);
  ctx.drawImage(source, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  // Optional vignette overlay
  if (effects.vignette > 0) {
    ctx.save();
    const grad = ctx.createRadialGradient(
      targetW / 2,
      targetH / 2,
      targetW * 0.2,
      targetW / 2,
      targetH / 2,
      targetW * 0.78
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, effects.vignette / 120)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.restore();
  }

  // Subtle corner telemetry HUD inside live injector preview
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
  ctx.fillRect(8, targetH - 30, targetW - 16, 22);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  const line = `${options.targetPkg} · #${options.frameIndex} · ${options.fps}fps · ${options.ptsText}`;
  ctx.fillText(line.slice(0, 44), 14, targetH - 15);
  ctx.restore();
}
