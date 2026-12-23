import type { CameraColorSettings, CameraEffectsSettings, CameraFrameMode } from '../types/copg';

export function buildCameraCssFilter(color: CameraColorSettings, effects: CameraEffectsSettings): string {
  const brightness = Math.max(0.2, Math.min(2.5, (color.brightness / 100) * (1 + color.exposure / 100)));
  const contrast = Math.max(0.2, Math.min(2.5, color.contrast / 100));
  const saturate = Math.max(0, Math.min(3, color.saturation / 100));
  const sepia = Math.max(0, Math.min(0.6, color.temperature > 0 ? color.temperature / 100 : 0));
  const hueShift = color.hue + color.tint * 0.6 + (color.temperature < 0 ? color.temperature * 0.45 : 0);

  const parts = [
    `brightness(${brightness.toFixed(3)})`,
    `contrast(${contrast.toFixed(3)})`,
    `saturate(${saturate.toFixed(3)})`,
  ];
  if (sepia > 0.005) parts.push(`sepia(${sepia.toFixed(3)})`);
  if (Math.abs(hueShift) > 0.2) parts.push(`hue-rotate(${hueShift.toFixed(1)}deg)`);
  if (effects.blur > 0) parts.push(`blur(${effects.blur.toFixed(1)}px)`);
  return parts.join(' ');
}

export function buildCameraTransform(
  effects: CameraEffectsSettings,
  gyroOffset?: { beta: number; gamma: number },
  shakeOffset?: { x: number; y: number }
): string {
  const scale = Math.max(0.5, Math.min(3, effects.zoom / 100));
  const scaleX = effects.mirror ? -scale : scale;
  const gyroX =
    effects.gyroMotionEnabled && gyroOffset
      ? (gyroOffset.gamma * effects.gyroSensitivity) / 100
      : 0;
  const gyroY =
    effects.gyroMotionEnabled && gyroOffset
      ? (gyroOffset.beta * effects.gyroSensitivity) / 100
      : 0;
  const tx = effects.panX + gyroX + (shakeOffset?.x ?? 0);
  const ty = effects.panY + gyroY + (shakeOffset?.y ?? 0);
  return `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) rotate(${effects.rotate}deg) scale(${scaleX.toFixed(3)}, ${scale.toFixed(3)})`;
}

export function frameModeToObjectFit(mode: CameraFrameMode): 'cover' | 'contain' | 'fill' {
  if (mode === 'fit') return 'contain';
  if (mode === 'stretch') return 'fill';
  return 'cover'; // 'fill' and 'crop'
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function validateStreamUrl(raw: string): { ok: boolean; normalized: string; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, normalized: '', error: 'Enter a stream URL.' };
  try {
    const u = new URL(trimmed);
    if (!['http:', 'https:', 'rtsp:', 'rtsps:', 'ws:', 'wss:'].includes(u.protocol)) {
      return { ok: false, normalized: trimmed, error: 'Use http(s), rtsp(s), or ws(s) protocol.' };
    }
    return { ok: true, normalized: u.toString() };
  } catch {
    return { ok: false, normalized: trimmed, error: 'Invalid URL format.' };
  }
}

export function targetShortCode(target: 'rear' | 'front' | 'both'): string {
  if (target === 'front') return 'F';
  if (target === 'both') return 'B';
  return 'R';
}
