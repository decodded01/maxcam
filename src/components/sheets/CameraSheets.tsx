import React, { useRef } from 'react';
import { RotateCcw } from 'lucide-react';
import { INITIAL_VIRTUAL_CAMERA } from '../../data/presets';
import type {
  CameraColorSettings,
  CameraEffectsSettings,
  CameraFrameMode,
  CameraSettings,
  CameraSlot,
} from '../../types/copg';
import {
  buildCameraCssFilter,
  buildCameraTransform,
  frameModeToObjectFit,
} from '../../utils/cameraMath';
import { BottomSheet, ToggleSwitch } from '../ui/Primitives';

/* ---- Color & Tone Sheet ---- */
export function CameraColorSheet({
  open,
  onClose,
  color,
  effects,
  activeSlot,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  color: CameraColorSettings;
  effects: CameraEffectsSettings;
  activeSlot: CameraSlot;
  onChange: (patch: Partial<CameraColorSettings>) => void;
}) {
  const filter = buildCameraCssFilter(color, effects);
  const transform = buildCameraTransform(effects);
  const objectFit = frameModeToObjectFit(effects.frameMode);

  const sliders: {
    key: keyof CameraColorSettings;
    label: string;
    min: number;
    max: number;
    unit?: string;
  }[] = [
    { key: 'brightness', label: 'Brightness', min: 50, max: 150, unit: '%' },
    { key: 'contrast', label: 'Contrast', min: 50, max: 150, unit: '%' },
    { key: 'saturation', label: 'Saturation', min: 0, max: 200, unit: '%' },
    { key: 'exposure', label: 'Exposure', min: -50, max: 50, unit: '' },
    { key: 'temperature', label: 'Warmth / Temp', min: -50, max: 50, unit: '' },
    { key: 'tint', label: 'Tint', min: -50, max: 50, unit: '' },
    { key: 'hue', label: 'Hue Rotate', min: -180, max: 180, unit: '°' },
  ];

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Color & Tone"
      subtitle="Live CSS/shader pipeline applied to the active camera slot."
      maxWidthClass="md:max-w-[540px]"
      footer={
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => onChange(INITIAL_VIRTUAL_CAMERA.color)}
            className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] font-semibold text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-2xl text-[13px] font-semibold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Done
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="relative h-44 w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-zinc-950">
          {activeSlot.mediaUrl ? (
            activeSlot.mediaType === 'video' ? (
              <video
                src={activeSlot.mediaUrl}
                muted
                loop
                autoPlay
                playsInline
                className="h-full w-full"
                style={{ objectFit, filter, transform }}
              />
            ) : (
              <img
                src={activeSlot.mediaUrl}
                alt={activeSlot.mediaName}
                className="h-full w-full"
                style={{ objectFit, filter, transform }}
              />
            )
          ) : (
            <div
              className="flex h-full w-full items-center justify-center bg-gradient-to-br from-indigo-500/40 via-teal-500/40 to-amber-400/40 text-[12px] font-semibold text-white"
              style={{ filter }}
            >
              Color calibration swatch (upload media for live frame)
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-2xl bg-[var(--bg-surface-subtle)] p-3.5">
          {sliders.map((s) => (
            <div key={s.key}>
              <div className="mb-1 flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[var(--text-secondary)]">{s.label}</span>
                <span className="font-mono-tech font-bold text-emerald-600 dark:text-emerald-400">
                  {color[s.key]}
                  {s.unit}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                value={color[s.key]}
                onChange={(e) => onChange({ [s.key]: Number(e.target.value) })}
                aria-label={s.label}
                className="h-2 w-full cursor-pointer accent-emerald-600"
              />
            </div>
          ))}
        </div>
      </div>
    </BottomSheet>
  );
}

/* ---- Frame, Transform & Effects Sheet (matching Image 5) ---- */
export function CameraEffectsSheet({
  open,
  onClose,
  color,
  effects,
  activeSlot,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  color: CameraColorSettings;
  effects: CameraEffectsSettings;
  activeSlot: CameraSlot;
  onChange: (patch: Partial<CameraEffectsSettings>) => void;
}) {
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const filter = buildCameraCssFilter(color, effects);
  const transform = buildCameraTransform(effects);
  const objectFit = frameModeToObjectFit(effects.frameMode);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Frame & Effects"
      subtitle="Drag the preview frame to pan · match Zoom, Rotate, Motion, RAW & Gyro."
      maxWidthClass="md:max-w-[540px]"
      footer={
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => onChange(INITIAL_VIRTUAL_CAMERA.effects)}
            className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] font-semibold text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-2xl text-[13px] font-semibold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Done
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Interactive Drag-to-Pan Frame Preview */}
        <div
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            dragStartRef.current = {
              x: e.clientX,
              y: e.clientY,
              panX: effects.panX,
              panY: effects.panY,
            };
          }}
          onPointerMove={(e) => {
            if (!dragStartRef.current) return;
            const dx = e.clientX - dragStartRef.current.x;
            const dy = e.clientY - dragStartRef.current.y;
            onChange({
              panX: Math.max(-100, Math.min(100, Math.round(dragStartRef.current.panX + dx * 0.6))),
              panY: Math.max(-100, Math.min(100, Math.round(dragStartRef.current.panY + dy * 0.6))),
            });
          }}
          onPointerUp={() => {
            dragStartRef.current = null;
          }}
          className="relative h-48 w-full cursor-grab overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-zinc-950 active:cursor-grabbing"
        >
          {activeSlot.mediaUrl ? (
            activeSlot.mediaType === 'video' ? (
              <video
                src={activeSlot.mediaUrl}
                muted
                loop
                autoPlay
                playsInline
                className="pointer-events-none h-full w-full"
                style={{ objectFit, filter, transform }}
              />
            ) : (
              <img
                src={activeSlot.mediaUrl}
                alt={activeSlot.mediaName}
                className="pointer-events-none h-full w-full"
                style={{ objectFit, filter, transform }}
              />
            )
          ) : (
            <div
              className="pointer-events-none flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 via-indigo-900/60 to-emerald-900/60 text-[12px] font-medium text-white/90"
              style={{ filter, transform }}
            >
              Drag frame to pan · live transform preview
            </div>
          )}

          {effects.vignette > 0 && (
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle, transparent 42%, rgba(0,0,0,${(effects.vignette / 115).toFixed(2)}) 100%)`,
              }}
            />
          )}
          {effects.grain > 0 && (
            <div
              className="pointer-events-none absolute inset-0 mix-blend-overlay"
              style={{
                opacity: effects.grain / 140,
                backgroundImage:
                  'repeating-radial-gradient(circle at 0 0, #fff, #000 1px, transparent 2px)',
              }}
            />
          )}
          <span className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-medium text-white">
            Drag to pan ({effects.panX}, {effects.panY})
          </span>
        </div>

        {/* FRAME AND TRANSFORM */}
        <div className="space-y-3 rounded-2xl bg-[var(--bg-surface-subtle)] p-3.5">
          <div className="text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
            Frame and Transform
          </div>
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--bg-surface)] p-1">
            {(
              [
                { id: 'fill', label: 'Fill frame' },
                { id: 'crop', label: 'Crop edges' },
              ] as { id: CameraFrameMode; label: string }[]
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChange({ frameMode: m.id })}
                className={`h-9 rounded-lg text-[12px] font-bold transition-all ${
                  effects.frameMode === m.id
                    ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {(['fit', 'stretch'] as CameraFrameMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onChange({ frameMode: m })}
                className={`h-8 rounded-xl border text-[11px] font-bold uppercase ${
                  effects.frameMode === m
                    ? 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[var(--text-secondary)]">Zoom</span>
              <span className="font-mono-tech font-bold text-emerald-600 dark:text-emerald-400">
                {effects.zoom}%
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={300}
              value={effects.zoom}
              onChange={(e) => onChange({ zoom: Number(e.target.value) })}
              className="h-2 w-full cursor-pointer accent-emerald-600"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[var(--text-secondary)]">Rotate</span>
              <span className="font-mono-tech font-bold text-emerald-600 dark:text-emerald-400">
                {effects.rotate}°
              </span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              value={effects.rotate}
              onChange={(e) => onChange({ rotate: Number(e.target.value) })}
              className="h-2 w-full cursor-pointer accent-emerald-600"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[13px] font-semibold text-[var(--text-primary)]">Mirror</span>
            <ToggleSwitch
              label="Mirror camera frame"
              checked={effects.mirror}
              onChange={(next) => onChange({ mirror: next })}
            />
          </div>
        </div>

        {/* CAMERA MOTION & OPTICAL EFFECTS */}
        <div className="space-y-3 rounded-2xl bg-[var(--bg-surface-subtle)] p-3.5">
          <div className="text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
            Camera Motion &amp; Effects
          </div>
          {[
            { key: 'motion' as const, label: 'Motion', min: 0, max: 100 },
            { key: 'shake' as const, label: 'Shake', min: 0, max: 100 },
            { key: 'grain' as const, label: 'Film Grain', min: 0, max: 100 },
            { key: 'vignette' as const, label: 'Vignette', min: 0, max: 100 },
            { key: 'blur' as const, label: 'Soft Blur', min: 0, max: 10 },
          ].map((s) => (
            <div key={s.key}>
              <div className="mb-1 flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[var(--text-secondary)]">{s.label}</span>
                <span className="font-mono-tech font-bold text-emerald-600 dark:text-emerald-400">
                  {effects[s.key]}
                </span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                value={effects[s.key]}
                onChange={(e) => onChange({ [s.key]: Number(e.target.value) })}
                className="h-2 w-full cursor-pointer accent-emerald-600"
              />
            </div>
          ))}
        </div>

        {/* GYROSCOPE & RAW PROCESSING (matching Image 6) */}
        <div className="space-y-3 rounded-2xl bg-[var(--bg-surface-subtle)] p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                Gyroscope motion
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                Image follows phone tilt independently of frame drag
              </div>
            </div>
            <ToggleSwitch
              label="Gyroscope motion"
              checked={effects.gyroMotionEnabled}
              onChange={(next) => onChange({ gyroMotionEnabled: next })}
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[var(--text-secondary)]">
                Gyroscope sensitivity
              </span>
              <span className="font-mono-tech font-bold text-emerald-600 dark:text-emerald-400">
                {effects.gyroSensitivity}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              step={5}
              value={effects.gyroSensitivity}
              onChange={(e) => onChange({ gyroSensitivity: Number(e.target.value) })}
              className="h-2 w-full cursor-pointer accent-emerald-600"
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                RAW processing
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                Compatible with Google Camera without full 12 MP cost
              </div>
            </div>
            <ToggleSwitch
              label="RAW processing"
              checked={effects.rawProcessing}
              onChange={(next) => onChange({ rawProcessing: next })}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                Full RAW processing
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                All RAW streams &amp; lens shading (higher GPU load)
              </div>
            </div>
            <ToggleSwitch
              label="Full RAW processing"
              checked={effects.fullRawProcessing}
              onChange={(next) => onChange({ fullRawProcessing: next })}
            />
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}

/* ---- Camera Settings Sheet ---- */
export function CameraSettingsSheet({
  open,
  onClose,
  settings,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  settings: CameraSettings;
  onChange: (patch: Partial<CameraSettings>) => void;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Camera Settings"
      subtitle="Virtual Camera2 / V4L2 output format, FPS, EXIF matching & audio."
      maxWidthClass="md:max-w-[500px]"
    >
      <div className="space-y-3.5">
        <div className="grid grid-cols-2 gap-2.5">
          <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
            Output Resolution
            <select
              value={settings.resolution}
              onChange={(e) =>
                onChange({ resolution: e.target.value as CameraSettings['resolution'] })
              }
              className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 text-[12px] font-medium text-[var(--text-primary)]"
            >
              <option value="1080x1920">1080 × 1920 (9:16 FHD)</option>
              <option value="720x1280">720 × 1280 (9:16 HD)</option>
              <option value="2160x3840">2160 × 3840 (4K UHD)</option>
              <option value="1080x1080">1080 × 1080 (1:1)</option>
            </select>
          </label>
          <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
            Frame Rate (FPS)
            <select
              value={settings.fps}
              onChange={(e) => {
                const val = Number(e.target.value) as CameraSettings['fps'];
                onChange({ fps: val, customFps: val });
              }}
              className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 text-[12px] font-medium text-[var(--text-primary)]"
            >
              <option value={24}>24 fps (Cinema)</option>
              <option value={30}>30 fps (Standard)</option>
              <option value={60}>60 fps (Smooth)</option>
            </select>
          </label>
          <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
            Video Codec
            <select
              value={settings.codec}
              onChange={(e) => onChange({ codec: e.target.value as CameraSettings['codec'] })}
              className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 text-[12px] font-medium text-[var(--text-primary)]"
            >
              <option value="H.264">H.264 (AVC)</option>
              <option value="HEVC">H.265 (HEVC)</option>
              <option value="VP9">VP9</option>
            </select>
          </label>
          <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
            Audio Mode
            <select
              value={settings.audioMode}
              onChange={(e) =>
                onChange({ audioMode: e.target.value as CameraSettings['audioMode'] })
              }
              className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 text-[12px] font-medium text-[var(--text-primary)]"
            >
              <option value="mute">Mute</option>
              <option value="source">Video source audio</option>
              <option value="passthrough">Live mic passthrough</option>
            </select>
          </label>
        </div>

        <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
          Orientation Lock
          <select
            value={settings.orientationLock}
            onChange={(e) =>
              onChange({
                orientationLock: e.target.value as CameraSettings['orientationLock'],
              })
            }
            className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 text-[12px] font-medium text-[var(--text-primary)]"
          >
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
            <option value="auto">Auto (Sensor)</option>
          </select>
        </label>

        <div className="space-y-2.5 rounded-2xl bg-[var(--bg-surface-subtle)] p-3.5">
          {[
            {
              key: 'repeatVideo' as const,
              label: 'Loop video playback',
              desc: 'Continuously repeat video source seamlessly',
            },
            {
              key: 'matchDeviceExif' as const,
              label: 'Match spoofed device EXIF',
              desc: 'Write active profile make/model into JPEG frames',
            },
            {
              key: 'autoStart' as const,
              label: 'Auto-start on camera open',
              desc: 'Inject feed automatically when target opens Camera2',
            },
          ].map((row) => (
            <div key={row.key} className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                  {row.label}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">{row.desc}</div>
              </div>
              <ToggleSwitch
                label={row.label}
                checked={settings[row.key]}
                onChange={(next) => onChange({ [row.key]: next })}
              />
            </div>
          ))}
        </div>

        {/* ReCam Direct cameraserver Engine Settings */}
        <div className="space-y-3 rounded-2xl bg-[var(--bg-surface-subtle)] p-3.5">
          <div className="text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
            ReCam Injection Engine
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
              Injection Mode
              <select
                value={settings.injectionMode}
                onChange={(e) =>
                  onChange({
                    injectionMode: e.target.value as CameraSettings['injectionMode'],
                  })
                }
                className="mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)]"
              >
                <option value="cameraserver">cameraserver (Direct)</option>
                <option value="camera2_hook">Camera2 / Xposed Hook</option>
              </select>
            </label>
            <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
              Shared-Memory Lanes
              <select
                value={settings.sharedMemoryLanes}
                onChange={(e) =>
                  onChange({
                    sharedMemoryLanes: e.target.value as CameraSettings['sharedMemoryLanes'],
                  })
                }
                className="mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)]"
              >
                <option value="single">Single Lane</option>
                <option value="dual">Dual (Preview + Full)</option>
                <option value="multi">Multi-lane (Adaptive)</option>
              </select>
            </label>
          </div>
          {[
            {
              key: 'c2dUbwcConvert' as const,
              label: 'C2D / Qualcomm UBWC convert',
              desc: 'Convert feeder buffers for Qualcomm compressed surfaces',
            },
            {
              key: 'preserveTimestamps' as const,
              label: 'Preserve capture timestamps',
              desc: 'Keep native hardware frame timestamps & metadata',
            },
            {
              key: 'cleanRestoreOnStop' as const,
              label: 'Clean hook restore on stop',
              desc: 'Detach feeder & restore stock cameraserver cleanly',
            },
          ].map((row) => (
            <div key={row.key} className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                  {row.label}
                </div>
                <div className="text-[10.5px] text-[var(--text-muted)]">{row.desc}</div>
              </div>
              <ToggleSwitch
                label={row.label}
                checked={settings[row.key]}
                onChange={(next) => onChange({ [row.key]: next })}
              />
            </div>
          ))}
        </div>
      </div>
    </BottomSheet>
  );
}
