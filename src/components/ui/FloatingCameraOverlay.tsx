import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Minus,
  Move,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  X,
} from 'lucide-react';
import type { CameraFrameMode, VirtualCameraState } from '../../types/copg';
import {
  buildCameraCssFilter,
  buildCameraTransform,
  formatDuration,
  frameModeToObjectFit,
} from '../../utils/cameraMath';
import { ToggleSwitch } from './Primitives';

interface FloatingCameraOverlayProps {
  camera: VirtualCameraState;
  onUpdateCamera: (updater: (prev: VirtualCameraState) => VirtualCameraState) => void;
  onOpenFrameSettings: () => void;
  onGoToCameraTab: () => void;
}

export function FloatingCameraOverlay({
  camera,
  onUpdateCamera,
  onOpenFrameSettings,
  onGoToCameraTab,
}: FloatingCameraOverlayProps) {
  const [pos, setPos] = useState({ x: 18, y: 68 });
  const [ballPos, setBallPos] = useState({ x: 18, y: 200 });
  const dragRef = useRef<{ dx: number; dy: number; isBall: boolean } | null>(null);
  const ballMovedRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoTime, setVideoTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [gyroOffset, setGyroOffset] = useState({ beta: 0, gamma: 0 });
  const [shakeOffset, setShakeOffset] = useState({ x: 0, y: 0 });

  const activeSlot =
    camera.slots.find((s) => s.id === camera.activeSlotId) ?? camera.slots[0];

  // Real deviceorientation hook for gyroscope motion
  useEffect(() => {
    if (!camera.floatingMenuOpen || !camera.effects.gyroMotionEnabled) {
      setGyroOffset({ beta: 0, gamma: 0 });
      return;
    }
    const handler = (ev: DeviceOrientationEvent) => {
      setGyroOffset({
        beta: Math.max(-20, Math.min(20, (ev.beta ?? 0) * 0.4)),
        gamma: Math.max(-20, Math.min(20, (ev.gamma ?? 0) * 0.4)),
      });
    };
    window.addEventListener('deviceorientation', handler);
    return () => window.removeEventListener('deviceorientation', handler);
  }, [camera.floatingMenuOpen, camera.effects.gyroMotionEnabled]);

  // Real procedural shake/motion offset loop
  useEffect(() => {
    if (
      !camera.floatingMenuOpen ||
      (camera.effects.shake <= 0 && camera.effects.motion <= 0)
    ) {
      setShakeOffset({ x: 0, y: 0 });
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const shakeAmp = (camera.effects.shake / 100) * 6;
      const motionAmp = (camera.effects.motion / 100) * 8;
      setShakeOffset({
        x: Math.sin(t * 2.1) * motionAmp + Math.sin(t * 17.3) * shakeAmp,
        y: Math.cos(t * 1.7) * motionAmp + Math.cos(t * 19.7) * shakeAmp,
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [camera.floatingMenuOpen, camera.effects.shake, camera.effects.motion]);

  if (!camera.floatingMenuOpen) return null;

  const startDrag = (e: React.PointerEvent, isBall: boolean) => {
    if (isBall) ballMovedRef.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
    const current = isBall ? ballPos : pos;
    dragRef.current = {
      dx: e.clientX - current.x,
      dy: e.clientY - current.y,
      isBall,
    };
  };

  const moveDrag = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const maxW = Math.max(20, window.innerWidth - (dragRef.current.isBall ? 60 : 340));
    const maxH = Math.max(20, window.innerHeight - (dragRef.current.isBall ? 60 : 120));
    const nx = Math.max(8, Math.min(maxW, e.clientX - dragRef.current.dx));
    const ny = Math.max(8, Math.min(maxH, e.clientY - dragRef.current.dy));
    if (dragRef.current.isBall) {
      if (Math.hypot(nx - ballPos.x, ny - ballPos.y) > 4) {
        ballMovedRef.current = true;
      }
      setBallPos({ x: nx, y: ny });
    } else {
      setPos({ x: nx, y: ny });
    }
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  // Minimized draggable Floating Ball!
  if (camera.floatingMinimized) {
    return (
      <button
        type="button"
        onPointerDown={(e) => startDrag(e, true)}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onClick={() => {
          if (ballMovedRef.current) {
            ballMovedRef.current = false;
            return;
          }
          onUpdateCamera((prev) => ({ ...prev, floatingMinimized: false }));
        }}
        aria-label="Restore MaxCam floating control"
        className="fixed z-50 flex h-14 w-14 touch-none items-center justify-center rounded-full border-2 border-white/25 bg-[#1b1c20] text-white shadow-2xl transition-transform active:scale-95"
        style={{ left: ballPos.x, top: ballPos.y }}
      >
        <Camera className="h-5 w-5 text-emerald-400" />
        <span
          className={`absolute right-1 top-1 h-2.5 w-2.5 rounded-full border border-[#1b1c20] ${
            camera.substitutionActive ? 'animate-pulse bg-emerald-400' : 'bg-amber-400'
          }`}
        />
      </button>
    );
  }

  const filter = buildCameraCssFilter(camera.color, camera.effects);
  const transform = buildCameraTransform(camera.effects, gyroOffset, shakeOffset);
  const objectFit = frameModeToObjectFit(camera.effects.frameMode);
  const bgAlpha = Math.max(0.35, Math.min(1, camera.settings.floatingOpacity / 100));

  return (
    <div
      role="dialog"
      aria-label="MaxCam Floating Camera Control"
      className="fixed z-50 w-[min(352px,calc(100vw-24px))] max-h-[82vh] overflow-y-auto rounded-[24px] border border-white/15 text-white shadow-2xl backdrop-blur-xl"
      style={{
        left: pos.x,
        top: pos.y,
        backgroundColor: `rgba(28, 29, 33, ${bgAlpha.toFixed(2)})`,
      }}
    >
      {/* Draggable Header */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          startDrag(e, false);
        }}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        className="sticky top-0 z-10 flex cursor-grab touch-none items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2.5 active:cursor-grabbing"
        style={{ backgroundColor: `rgba(28, 29, 33, ${Math.min(1, bgAlpha + 0.04).toFixed(2)})` }}
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10">
            <Move className="h-4 w-4 text-emerald-400" />
          </span>
          <div>
            <div className="text-[12px] font-extrabold tracking-wide text-white uppercase">
              MaxCam
            </div>
            <div className="text-[9px] font-semibold tracking-wider text-white/55 uppercase">
              Camera Control
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onUpdateCamera((prev) => ({ ...prev, floatingMinimized: true }))}
            aria-label="Minimize to floating ball"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white/80 hover:bg-white/20"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onUpdateCamera((prev) => ({ ...prev, floatingMenuOpen: false }))}
            aria-label="Close floating camera control"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-white/80 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="space-y-3 p-3.5">
        {/* Opacity Slider (Menu · XX%) */}
        <div className="flex items-center gap-3 text-[11px]">
          <span className="font-mono-tech w-20 shrink-0 text-white/75">
            Menu · {camera.settings.floatingOpacity}%
          </span>
          <input
            type="range"
            min={20}
            max={100}
            value={camera.settings.floatingOpacity}
            onChange={(e) =>
              onUpdateCamera((prev) => ({
                ...prev,
                settings: { ...prev.settings, floatingOpacity: Number(e.target.value) },
              }))
            }
            aria-label="Floating menu opacity"
            className="h-1.5 flex-1 cursor-pointer accent-emerald-500"
          />
        </div>

        {/* Slots Row (matching Image 4) */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="font-bold text-white">Slots · {camera.slots.length}</span>
            <span className="text-white/50">
              Slot #{activeSlot.number} · {activeSlot.target.toUpperCase()}
            </span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {camera.slots.map((slot) => {
              const active = slot.id === activeSlot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() =>
                    onUpdateCamera((prev) => ({ ...prev, activeSlotId: slot.id }))
                  }
                  className={`flex w-[92px] shrink-0 flex-col overflow-hidden rounded-xl border-2 text-left transition-colors ${
                    active ? 'border-emerald-500 bg-emerald-500/15' : 'border-white/10 bg-white/5'
                  }`}
                >
                  <div className="relative flex h-14 w-full items-center justify-center bg-black/50 text-[10px] text-white/45">
                    {slot.mediaUrl ? (
                      slot.mediaType === 'video' ? (
                        <video
                          src={slot.mediaUrl}
                          muted
                          playsInline
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <img
                          src={slot.mediaUrl}
                          alt={slot.mediaName}
                          className="h-full w-full object-cover"
                        />
                      )
                    ) : (
                      'No source'
                    )}
                  </div>
                  <div className="p-1.5">
                    <div className="flex items-center gap-1 text-[9px] font-bold uppercase text-white">
                      {active && <Check className="h-2.5 w-2.5 text-emerald-400" />}
                      #{slot.number} · {slot.target}
                    </div>
                    <div className="truncate text-[9px] text-white/60">
                      {slot.mediaName || slot.streamUrl || 'Empty'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* SOURCE PREVIEW */}
        <div className="relative h-40 w-full overflow-hidden rounded-2xl border border-white/10 bg-black">
          {activeSlot.mediaUrl ? (
            activeSlot.mediaType === 'video' ? (
              <video
                ref={videoRef}
                src={activeSlot.mediaUrl}
                muted={camera.settings.audioMode === 'mute'}
                loop={camera.settings.repeatVideo}
                autoPlay
                playsInline
                onTimeUpdate={(e) => setVideoTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => setVideoDuration(e.currentTarget.duration || 0)}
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
            <div className="flex h-full items-center justify-center text-[11px] text-white/50">
              No media loaded in Slot #{activeSlot.number}
            </div>
          )}
          {camera.effects.vignette > 0 && (
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle, transparent 42%, rgba(0,0,0,${(camera.effects.vignette / 115).toFixed(2)}) 100%)`,
              }}
            />
          )}
        </div>

        {/* Video Playback Scrubber & Controls (matching Image 6) */}
        {activeSlot.mediaType === 'video' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono-tech text-white/80">
                {formatDuration(videoTime)} / {formatDuration(videoDuration || activeSlot.mediaDurationSec)}
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateCamera((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, repeatVideo: !prev.settings.repeatVideo },
                  }))
                }
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold ${
                  camera.settings.repeatVideo
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-white/10 text-white/60'
                }`}
              >
                <Repeat className="h-3 w-3" />
                Repeat
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(1, videoDuration || activeSlot.mediaDurationSec || 1)}
              step={0.1}
              value={videoTime}
              onChange={(e) => {
                const next = Number(e.target.value);
                setVideoTime(next);
                if (videoRef.current) videoRef.current.currentTime = next;
              }}
              aria-label="Video playback position"
              className="h-1.5 w-full cursor-pointer accent-emerald-400"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const v = videoRef.current;
                  if (!v) return;
                  if (v.paused) {
                    void v.play();
                    setIsPaused(false);
                  } else {
                    v.pause();
                    setIsPaused(true);
                  }
                }}
                className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-white/10 text-[12px] font-semibold hover:bg-white/15"
              >
                {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                {isPaused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const v = videoRef.current;
                  if (!v) return;
                  v.currentTime = 0;
                  setVideoTime(0);
                  void v.play();
                  setIsPaused(false);
                }}
                className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-white/10 text-[12px] font-semibold hover:bg-white/15"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restart
              </button>
            </div>
          </div>
        )}

        {/* Quick Links */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenFrameSettings}
            className="h-9 rounded-xl bg-white/8 text-[11px] font-semibold text-white/90 hover:bg-white/14"
          >
            Frame settings ▸
          </button>
          <button
            type="button"
            onClick={onGoToCameraTab}
            className="h-9 rounded-xl bg-white/8 text-[11px] font-semibold text-white/90 hover:bg-white/14"
          >
            Manage slots ▸
          </button>
        </div>

        {/* Gyroscope & RAW Processing Controls */}
        <div className="space-y-2.5 rounded-2xl bg-white/5 p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[12px] font-semibold">Gyroscope motion</div>
              <div className="text-[10px] text-white/55">Follow phone tilt</div>
            </div>
            <ToggleSwitch
              label="Gyroscope motion overlay"
              checked={camera.effects.gyroMotionEnabled}
              onChange={(next) =>
                onUpdateCamera((prev) => ({
                  ...prev,
                  effects: { ...prev.effects, gyroMotionEnabled: next },
                }))
              }
            />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between text-[10px]">
              <span className="text-white/70">Gyroscope sensitivity</span>
              <span className="font-mono-tech font-bold text-emerald-400">
                {camera.effects.gyroSensitivity}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              step={5}
              value={camera.effects.gyroSensitivity}
              onChange={(e) =>
                onUpdateCamera((prev) => ({
                  ...prev,
                  effects: { ...prev.effects, gyroSensitivity: Number(e.target.value) },
                }))
              }
              className="h-1.5 w-full cursor-pointer accent-emerald-500"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold">RAW processing</span>
            <ToggleSwitch
              label="RAW processing overlay"
              checked={camera.effects.rawProcessing}
              onChange={(next) =>
                onUpdateCamera((prev) => ({
                  ...prev,
                  effects: { ...prev.effects, rawProcessing: next },
                }))
              }
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold">Full RAW processing</span>
            <ToggleSwitch
              label="Full RAW processing overlay"
              checked={camera.effects.fullRawProcessing}
              onChange={(next) =>
                onUpdateCamera((prev) => ({
                  ...prev,
                  effects: { ...prev.effects, fullRawProcessing: next },
                }))
              }
            />
          </div>
        </div>

        {/* Fit / Fill / Stretch + Mirror */}
        <div className="grid grid-cols-3 gap-1.5">
          {(['fit', 'fill', 'stretch'] as CameraFrameMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() =>
                onUpdateCamera((prev) => ({
                  ...prev,
                  effects: { ...prev.effects, frameMode: m },
                }))
              }
              className={`h-8 rounded-lg text-[11px] font-bold capitalize ${
                camera.effects.frameMode === m
                  ? 'bg-emerald-600/35 text-emerald-300'
                  : 'bg-white/8 text-white/70'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() =>
            onUpdateCamera((prev) => ({
              ...prev,
              effects: { ...prev.effects, mirror: !prev.effects.mirror },
            }))
          }
          className="h-8 w-full rounded-lg bg-white/8 text-[11px] font-semibold text-white/85"
        >
          Mirror: {camera.effects.mirror ? 'on' : 'off'}
        </button>

        {/* Live Session Feeder Telemetry Pill */}
        <div className="font-mono-tech flex items-center justify-between gap-2 rounded-xl bg-white/8 px-2.5 py-1.5 text-[10px] text-white/80">
          <span className="truncate">{camera.settings.targetSessionPkg || 'All Camera2'}</span>
          <span className="shrink-0 font-bold text-emerald-400">
            {camera.settings.customFps ?? camera.settings.fps} FPS · {(camera.settings.timestampMode ?? 'realtime').toUpperCase()}
          </span>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 pt-2.5">
          <span
            className={`text-[12px] font-semibold ${
              camera.substitutionActive ? 'text-emerald-400' : 'text-white/60'
            }`}
          >
            {camera.substitutionActive ? 'Camera feed on' : 'Standby'}
          </span>
          <button
            type="button"
            onClick={() =>
              onUpdateCamera((prev) => ({
                ...prev,
                substitutionActive: !prev.substitutionActive,
              }))
            }
            className={`h-9 rounded-xl px-5 text-[12px] font-bold text-white ${
              camera.substitutionActive ? 'bg-[#b91c1c]' : 'bg-emerald-600'
            }`}
          >
            {camera.substitutionActive ? 'Stop' : 'Start'}
          </button>
        </div>
      </div>
    </div>
  );
}
