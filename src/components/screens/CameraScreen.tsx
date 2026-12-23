import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Film,
  Frame,
  Globe,
  Layers,
  Monitor,
  Palette,
  Play,
  Plus,
  Radio,
  Settings,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import type {
  CameraSlot,
  CameraStreamProtocol,
  CameraTarget,
  PackageEntry,
  SharedMediaFile,
  VirtualCameraState,
} from '../../types/copg';
import {
  buildCameraCssFilter,
  buildCameraTransform,
  formatBytes,
  formatDuration,
  frameModeToObjectFit,
  targetShortCode,
  validateStreamUrl,
} from '../../utils/cameraMath';
import {
  clampTargetFps,
  computeFrameIntervalMs,
  computeFramePtsNs,
  drawMediaFrameToCanvas,
  formatPtsTimestamp,
  type TimestampMode,
} from '../../utils/cameraFrameFeeder';
import { deleteCameraMedia, probeCameraStream, uploadCameraMedia } from '../../utils/api';
import { ToggleSwitch } from '../ui/Primitives';

interface CameraScreenProps {
  camera: VirtualCameraState;
  packages: PackageEntry[];
  onUpdateCamera: (updater: (prev: VirtualCameraState) => VirtualCameraState) => void;
  onOpenColor: () => void;
  onOpenEffects: () => void;
  onOpenSettings: () => void;
  onOpenExifInjector: () => void;
  onToast: (msg: string) => void;
  onLog: (msg: string) => void;
}

export function CameraScreen({
  camera,
  packages,
  onUpdateCamera,
  onOpenColor,
  onOpenEffects,
  onOpenSettings,
  onOpenExifInjector,
  onToast,
  onLog,
}: CameraScreenProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const liveVideoRef = useRef<HTMLVideoElement>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const sessionCanvasRef = useRef<HTMLCanvasElement>(null);
  const sessionVideoRef = useRef<HTMLVideoElement>(null);
  const sessionImageRef = useRef<HTMLImageElement | null>(null);
  const fallbackCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [uploading, setUploading] = useState(false);
  const [probing, setProbing] = useState(false);
  const [liveActive, setLiveActive] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [holdSlotId, setHoldSlotId] = useState<string | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const [feederHud, setFeederHud] = useState<{
    frameIndex: number;
    measuredFps: number;
    ptsText: string;
  }>({
    frameIndex: 0,
    measuredFps: clampTargetFps(camera.settings.customFps ?? camera.settings.fps),
    ptsText: '00:00:00.000',
  });

  const stopLiveCapture = () => {
    if (liveStreamRef.current) {
      liveStreamRef.current.getTracks().forEach((t) => t.stop());
      liveStreamRef.current = null;
    }
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
    setLiveActive(false);
  };

  const startLiveCapture = async (kind: 'webcam' | 'screen') => {
    stopLiveCapture();
    setLiveError(null);
    if (!navigator.mediaDevices) {
      const msg = 'Live media capture is unavailable in this browser context.';
      setLiveError(msg);
      onToast(msg);
      return;
    }
    try {
      const stream =
        kind === 'screen'
          ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
          : await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      liveStreamRef.current = stream;
      if (liveVideoRef.current) {
        liveVideoRef.current.srcObject = stream;
      }
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        stopLiveCapture();
      });
      setLiveActive(true);
      onLog(`ReCam live ${kind} feed connected`);
      onToast(`Live ${kind === 'screen' ? 'screen' : 'webcam'} feed active`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Camera or screen capture permission denied.';
      setLiveError(msg);
      onToast('Live capture unavailable or denied');
    }
  };

  useEffect(() => {
    return () => {
      if (liveStreamRef.current) {
        liveStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const activeSlot =
    camera.slots.find((s) => s.id === camera.activeSlotId) ?? camera.slots[0];

  const targetFps = clampTargetFps(camera.settings.customFps ?? camera.settings.fps);
  const timestampMode: TimestampMode =
    camera.settings.timestampMode ??
    (camera.settings.preserveTimestamps ? 'preserved' : 'realtime');
  const loopStaticMotion = camera.settings.loopStaticMotion ?? true;
  const targetSessionPkg = camera.settings.targetSessionPkg || 'com.google.android.GoogleCamera';

  // Keep loaded HTMLImageElement synced to active file image URL
  useEffect(() => {
    if (activeSlot.sourceType === 'file' && activeSlot.mediaType === 'image' && activeSlot.mediaUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        sessionImageRef.current = img;
      };
      img.src = activeSlot.mediaUrl;
    } else {
      sessionImageRef.current = null;
    }
  }, [activeSlot.sourceType, activeSlot.mediaType, activeSlot.mediaUrl]);

  // Real-time Capture Session Frame Loop
  useEffect(() => {
    const canvas = sessionCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!fallbackCanvasRef.current) {
      const fc = document.createElement('canvas');
      fc.width = 360;
      fc.height = 640;
      const fctx = fc.getContext('2d');
      if (fctx) {
        const grad = fctx.createLinearGradient(0, 0, 360, 640);
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(0.55, '#1e1b4b');
        grad.addColorStop(1, '#042f2e');
        fctx.fillStyle = grad;
        fctx.fillRect(0, 0, 360, 640);
        fctx.strokeStyle = 'rgba(255,255,255,0.12)';
        fctx.lineWidth = 1;
        for (let x = 45; x < 360; x += 45) {
          fctx.beginPath();
          fctx.moveTo(x, 0);
          fctx.lineTo(x, 640);
          fctx.stroke();
        }
        for (let y = 80; y < 640; y += 80) {
          fctx.beginPath();
          fctx.moveTo(0, y);
          fctx.lineTo(360, y);
          fctx.stroke();
        }
        fctx.strokeStyle = 'rgba(20,184,166,0.75)';
        fctx.lineWidth = 2;
        fctx.beginPath();
        fctx.arc(180, 300, 68, 0, Math.PI * 2);
        fctx.stroke();
        fctx.fillStyle = '#e2e8f0';
        fctx.font = 'bold 14px ui-monospace, monospace';
        fctx.textAlign = 'center';
        fctx.fillText('MAXCAM CAMERA2 SURFACE', 180, 296);
        fctx.font = '11px ui-monospace, monospace';
        fctx.fillStyle = '#94a3b8';
        fctx.fillText('Load JPG/MP4 or inject EXIF photo', 180, 318);
      }
      fallbackCanvasRef.current = fc;
    }

    const intervalMs = computeFrameIntervalMs(targetFps);
    let frameIndex = 0;
    let lastDrawMs = performance.now();
    let fpsCounterStart = performance.now();
    let fpsCounterFrames = 0;
    let measuredFps = targetFps;
    let rafId = 0;

    const renderFrame = (nowMs: number, force = false) => {
      const elapsed = nowMs - lastDrawMs;
      if (!force && elapsed < intervalMs - 1.5) {
        rafId = requestAnimationFrame((ts) => renderFrame(ts, false));
        return;
      }
      lastDrawMs = nowMs;

      if (camera.substitutionActive) {
        frameIndex += 1;
        fpsCounterFrames += 1;
      }

      if (nowMs - fpsCounterStart >= 500) {
        measuredFps = camera.substitutionActive
          ? Math.max(1, Math.min(120, Math.round((fpsCounterFrames * 1000) / (nowMs - fpsCounterStart))))
          : targetFps;
        fpsCounterStart = nowMs;
        fpsCounterFrames = 0;
      }

      const ptsNs = computeFramePtsNs({
        mode: timestampMode,
        frameIndex,
        fps: targetFps,
        nowMs: Date.now(),
        customTimestampIso: camera.settings.customTimestampIso,
      });
      const ptsText = formatPtsTimestamp(ptsNs);

      let drawSource: CanvasImageSource & { width: number; height: number } =
        fallbackCanvasRef.current!;

      if (activeSlot.sourceType === 'live' && liveActive && liveVideoRef.current && liveVideoRef.current.readyState >= 2) {
        const v = liveVideoRef.current;
        if (v.videoWidth > 0 && v.width !== v.videoWidth) {
          v.width = v.videoWidth;
          v.height = v.videoHeight;
        }
        drawSource = v;
      } else if (
        activeSlot.sourceType === 'file' &&
        activeSlot.mediaType === 'video' &&
        sessionVideoRef.current &&
        sessionVideoRef.current.readyState >= 2
      ) {
        const v = sessionVideoRef.current;
        if (v.videoWidth > 0 && v.width !== v.videoWidth) {
          v.width = v.videoWidth;
          v.height = v.videoHeight;
        }
        drawSource = v;
      } else if (
        activeSlot.sourceType === 'file' &&
        activeSlot.mediaType === 'image' &&
        sessionImageRef.current &&
        sessionImageRef.current.complete &&
        sessionImageRef.current.naturalWidth > 0
      ) {
        drawSource = sessionImageRef.current;
      }

      const phaseRad = (nowMs / 1000) * 1.8;
      drawMediaFrameToCanvas(ctx, drawSource, canvas.width, canvas.height, {
        color: camera.color,
        effects: camera.effects,
        loopStaticMotion: camera.substitutionActive && loopStaticMotion,
        phaseRad,
        frameIndex,
        ptsText,
        targetPkg: targetSessionPkg,
        fps: measuredFps,
      });

      if (frameIndex % Math.max(1, Math.round(targetFps / 8)) === 0 || force) {
        setFeederHud({
          frameIndex,
          measuredFps,
          ptsText,
        });
      }

      if (camera.substitutionActive || activeSlot.mediaType === 'video' || liveActive) {
        rafId = requestAnimationFrame((ts) => renderFrame(ts, false));
      }
    };

    renderFrame(performance.now(), true);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    activeSlot.id,
    activeSlot.sourceType,
    activeSlot.mediaType,
    activeSlot.mediaUrl,
    camera.substitutionActive,
    camera.color,
    camera.effects,
    camera.settings.customTimestampIso,
    targetFps,
    timestampMode,
    loopStaticMotion,
    targetSessionPkg,
    liveActive,
  ]);

  const updateActiveSlot = (patch: Partial<CameraSlot>) => {
    onUpdateCamera((prev) => ({
      ...prev,
      slots: prev.slots.map((s) => (s.id === activeSlot.id ? { ...s, ...patch } : s)),
    }));
  };

  const handleAddSlot = () => {
    if (camera.slots.length >= 12) {
      onToast('Maximum 12 camera slots reached');
      return;
    }
    const nextNum =
      camera.slots.reduce((max, s) => Math.max(max, s.number), 0) + 1;
    const newSlot: CameraSlot = {
      id: `slot-${Date.now()}`,
      number: nextNum,
      target: nextNum % 2 === 0 ? 'front' : 'rear',
      sourceType: 'file',
      mediaFileId: null,
      mediaName: '',
      mediaType: null,
      mediaUrl: '',
      mediaWidth: 0,
      mediaHeight: 0,
      mediaSizeBytes: 0,
      mediaDurationSec: 0,
      streamUrl: '',
      streamProtocol: 'hls',
      streamStatus: 'idle',
    };
    onUpdateCamera((prev) => ({
      ...prev,
      activeSlotId: newSlot.id,
      slots: [...prev.slots, newSlot],
    }));
    onToast(`Added Slot ${String(nextNum).padStart(2, '0')}`);
  };

  const handleRemoveSlot = (slotId: string) => {
    if (camera.slots.length <= 1) {
      onToast('At least one slot is required');
      return;
    }
    onUpdateCamera((prev) => {
      const remaining = prev.slots.filter((s) => s.id !== slotId);
      return {
        ...prev,
        slots: remaining,
        activeSlotId:
          prev.activeSlotId === slotId ? remaining[0].id : prev.activeSlotId,
      };
    });
    setHoldSlotId(null);
    onToast('Slot removed');
  };

  const readMediaMeta = (
    file: File
  ): Promise<{ width: number; height: number; durationSec?: number; dataUrl: string }> => {
    return new Promise((resolve) => {
      const isVideo = file.type.startsWith('video/');
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (isVideo) {
          const video = document.createElement('video');
          video.preload = 'metadata';
          video.onloadedmetadata = () => {
            resolve({
              width: video.videoWidth || 1080,
              height: video.videoHeight || 1920,
              durationSec: Number.isFinite(video.duration) ? video.duration : 0,
              dataUrl,
            });
          };
          video.onerror = () => resolve({ width: 1080, height: 1920, durationSec: 0, dataUrl });
          video.src = dataUrl;
        } else {
          const img = new Image();
          img.onload = () => {
            resolve({
              width: img.naturalWidth || 1080,
              height: img.naturalHeight || 1920,
              dataUrl,
            });
          };
          img.onerror = () => resolve({ width: 1080, height: 1920, dataUrl });
          img.src = dataUrl;
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      onToast('Please choose an image or video file');
      return;
    }
    setUploading(true);
    try {
      const meta = await readMediaMeta(file);
      const uploaded = await uploadCameraMedia({
        name: file.name,
        mimeType: file.type,
        dataBase64: meta.dataUrl,
        width: meta.width,
        height: meta.height,
        durationSec: meta.durationSec,
      });

      const sharedRecord: SharedMediaFile = uploaded.ok
        ? uploaded.file
        : {
            id: `local-${Date.now()}`,
            name: file.name,
            mediaType: file.type.startsWith('video/') ? 'video' : 'image',
            mimeType: file.type,
            sizeBytes: file.size,
            width: meta.width,
            height: meta.height,
            durationSec: meta.durationSec,
            url: meta.dataUrl,
            createdAt: new Date().toISOString(),
          };

      onUpdateCamera((prev) => ({
        ...prev,
        sharedFiles: [sharedRecord, ...prev.sharedFiles].slice(0, 20),
        slots: prev.slots.map((s) =>
          s.id === activeSlot.id
            ? {
                ...s,
                sourceType: 'file',
                mediaFileId: sharedRecord.id,
                mediaName: sharedRecord.name,
                mediaType: sharedRecord.mediaType,
                mediaUrl: sharedRecord.url,
                mediaWidth: sharedRecord.width,
                mediaHeight: sharedRecord.height,
                mediaSizeBytes: sharedRecord.sizeBytes,
                mediaDurationSec: sharedRecord.durationSec ?? 0,
              }
            : s
        ),
      }));
      onLog(
        `Camera Slot ${String(activeSlot.number).padStart(2, '0')} loaded ${sharedRecord.name} (${sharedRecord.width}×${sharedRecord.height})`
      );
      onToast(
        uploaded.ok
          ? `Uploaded ${sharedRecord.name} to server`
          : `Loaded ${sharedRecord.name} locally`
      );
    } finally {
      setUploading(false);
    }
  };

  const handleAssignSharedFile = (file: SharedMediaFile) => {
    updateActiveSlot({
      sourceType: 'file',
      mediaFileId: file.id,
      mediaName: file.name,
      mediaType: file.mediaType,
      mediaUrl: file.url,
      mediaWidth: file.width,
      mediaHeight: file.height,
      mediaSizeBytes: file.sizeBytes,
      mediaDurationSec: file.durationSec ?? 0,
    });
    onToast(`Assigned ${file.name} to Slot ${String(activeSlot.number).padStart(2, '0')}`);
  };

  const handleDeleteSharedFile = async (file: SharedMediaFile) => {
    if (!file.id.startsWith('local-')) {
      await deleteCameraMedia(file.id);
    }
    onUpdateCamera((prev) => ({
      ...prev,
      sharedFiles: prev.sharedFiles.filter((f) => f.id !== file.id),
      slots: prev.slots.map((s) =>
        s.mediaFileId === file.id
          ? {
              ...s,
              mediaFileId: null,
              mediaName: '',
              mediaType: null,
              mediaUrl: '',
              mediaWidth: 0,
              mediaHeight: 0,
              mediaSizeBytes: 0,
              mediaDurationSec: 0,
            }
          : s
      ),
    }));
    onToast(`Deleted ${file.name}`);
  };

  const handleProbeStream = async () => {
    const check = validateStreamUrl(activeSlot.streamUrl);
    if (!check.ok) {
      updateActiveSlot({ streamStatus: 'error' });
      onToast(check.error ?? 'Invalid stream URL');
      return;
    }
    setProbing(true);
    try {
      const result = await probeCameraStream(check.normalized);
      if (result.ok) {
        updateActiveSlot({
          streamUrl: check.normalized,
          streamStatus: 'ok',
          streamLatencyMs: result.latencyMs,
        });
        onToast(
          result.note
            ? result.note
            : `Stream reachable (${result.latencyMs ?? 0}ms)`
        );
      } else {
        updateActiveSlot({ streamStatus: 'error' });
        onToast(result.error ?? 'Stream unreachable');
      }
    } finally {
      setProbing(false);
    }
  };

  const handleToggleSubstitution = () => {
    const next = !camera.substitutionActive;
    onUpdateCamera((prev) => ({
      ...prev,
      substitutionActive: next,
      floatingMenuOpen: next ? prev.floatingMenuOpen : false,
    }));
    onLog(
      `Virtual camera substitution -> ${next ? `ACTIVE (${targetFps}fps · ${timestampMode} · ${targetSessionPkg})` : 'STOPPED'}`
    );
    onToast(next ? 'Virtual camera substitution started' : 'Virtual camera substitution stopped');
  };

  const slotLabel = String(activeSlot.number).padStart(2, '0');
  const cssFilter = buildCameraCssFilter(camera.color, camera.effects);
  const cssTransform = buildCameraTransform(camera.effects);
  const objectFit = frameModeToObjectFit(camera.effects.frameMode);

  const sessionTargets = Array.from(
    new Set([
      'com.google.android.GoogleCamera',
      ...packages.map((p) => p.packageName),
    ])
  );

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Hidden looping video element used as live frame source when active slot holds video */}
      {activeSlot.sourceType === 'file' &&
        activeSlot.mediaType === 'video' &&
        activeSlot.mediaUrl && (
          <video
            ref={sessionVideoRef}
            src={activeSlot.mediaUrl}
            muted
            loop
            autoPlay
            playsInline
            crossOrigin="anonymous"
            className="hidden"
          />
        )}

      {/* Top Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-sm"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Camera className="h-4 w-4" />
          </span>
          <span className="text-[16px] font-extrabold tracking-tight text-[var(--text-primary)]">
            MaxCam
          </span>
        </div>
        <span className="font-mono-tech rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-bold tracking-wider text-[var(--text-secondary)]">
          {slotLabel} / CONTROL
        </span>
      </div>

      <h1 className="text-[30px] font-extrabold leading-none tracking-tight text-[var(--text-primary)]">
        Control
      </h1>

      {/* Status Bar */}
      <div className="copg-card flex items-center justify-between rounded-2xl px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              camera.substitutionActive
                ? 'animate-pulse bg-emerald-500'
                : 'bg-emerald-500/80'
            }`}
          />
          <span className="text-[11px] font-bold tracking-wider text-[var(--text-primary)] uppercase">
            {camera.substitutionActive
              ? `Virtual camera active · ${feederHud.measuredFps} FPS`
              : 'MaxCam ready · Free open'}
          </span>
        </div>
        <span className="font-mono-tech text-[11px] font-semibold text-[var(--text-secondary)]">
          slots {camera.slots.length} / 12
        </span>
      </div>

      {/* SOURCES Strip */}
      <div>
        <div className="mb-2 flex items-center justify-between px-0.5 text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
          <span>Sources</span>
          <span>Tap to activate · Hold to remove</span>
        </div>
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {camera.slots.map((slot) => {
            const isActive = slot.id === activeSlot.id;
            const numLabel = String(slot.number).padStart(2, '0');
            return (
              <div
                key={slot.id}
                onPointerDown={() => {
                  holdTimerRef.current = window.setTimeout(() => {
                    setHoldSlotId(slot.id);
                  }, 520);
                }}
                onPointerUp={() => {
                  if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
                }}
                onPointerLeave={() => {
                  if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
                }}
                className="relative shrink-0"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (holdSlotId === slot.id) {
                      setHoldSlotId(null);
                      return;
                    }
                    onUpdateCamera((prev) => ({ ...prev, activeSlotId: slot.id }));
                  }}
                  className={`relative flex h-[118px] w-[98px] flex-col items-center justify-center overflow-hidden rounded-[20px] border-2 transition-all ${
                    isActive
                      ? 'border-emerald-500 bg-[var(--bg-surface)] shadow-sm'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                  }`}
                >
                  {slot.mediaUrl && slot.sourceType === 'file' && (
                    slot.mediaType === 'video' ? (
                      <video
                        src={slot.mediaUrl}
                        muted
                        playsInline
                        className="absolute inset-0 h-full w-full opacity-55"
                        style={{
                          objectFit,
                          filter: cssFilter,
                          transform: isActive ? cssTransform : undefined,
                        }}
                      />
                    ) : (
                      <img
                        src={slot.mediaUrl}
                        alt={slot.mediaName}
                        className="absolute inset-0 h-full w-full opacity-60"
                        style={{
                          objectFit,
                          filter: cssFilter,
                          transform: isActive ? cssTransform : undefined,
                        }}
                      />
                    )
                  )}

                  <div className="absolute left-1.5 right-1.5 top-1.5 flex items-center justify-between">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-black/80 text-[10px] font-bold text-white">
                      {targetShortCode(slot.target)}
                    </span>
                    {isActive && (
                      <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold tracking-wide text-white uppercase">
                        Active
                      </span>
                    )}
                  </div>

                  <span
                    className={`relative z-10 text-[28px] font-extrabold leading-none tracking-tight ${
                      slot.mediaUrl && slot.sourceType === 'file'
                        ? 'text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {numLabel}
                  </span>

                  <span className="relative z-10 mt-2 inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface)]/92 px-2 py-0.5 text-[9px] font-bold uppercase text-[var(--text-secondary)] shadow-sm">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        slot.sourceType === 'stream'
                          ? slot.streamStatus === 'ok'
                            ? 'bg-emerald-500'
                            : 'bg-sky-500'
                          : slot.mediaUrl
                            ? 'bg-emerald-500'
                            : 'bg-amber-500'
                      }`}
                    />
                    {slot.sourceType === 'stream'
                      ? 'STREAM'
                      : slot.sourceType === 'live'
                        ? 'LIVE'
                        : 'FILE'}
                  </span>
                </button>

                {holdSlotId === slot.id && camera.slots.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveSlot(slot.id)}
                    aria-label={`Remove slot ${numLabel}`}
                    className="absolute -right-1.5 -top-1.5 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-rose-600 text-white shadow-md"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}

          {camera.slots.length < 12 && (
            <button
              type="button"
              onClick={handleAddSlot}
              aria-label="Add camera slot"
              className="flex h-[118px] w-[86px] shrink-0 flex-col items-center justify-center gap-1 rounded-[20px] border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] text-[11px] font-bold tracking-wider text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-text)]"
            >
              <Plus className="h-5 w-5" />
              <span>ADD</span>
            </button>
          )}
        </div>
      </div>

      {/* CONFIGURE · SLOT XX */}
      <div className="space-y-3">
        <div className="px-0.5 text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
          Configure · Slot {slotLabel}
        </div>

        <div className="grid grid-cols-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
          {(
            [
              { id: 'file', label: 'FILE' },
              { id: 'stream', label: 'STREAM' },
              { id: 'live', label: 'LIVE FEED' },
            ] as const
          ).map((tab) => {
            const active = activeSlot.sourceType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => updateActiveSlot({ sourceType: tab.id })}
                className={`h-10 rounded-xl text-[11px] font-bold tracking-wider transition-all ${
                  active
                    ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div>
          <div className="mb-1.5 px-0.5 text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
            Camera Target
          </div>
          <div className="grid grid-cols-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
            {(['rear', 'front', 'both'] as CameraTarget[]).map((t) => {
              const active = activeSlot.target === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => updateActiveSlot({ target: t })}
                  className={`h-9 rounded-xl text-[12px] font-semibold capitalize transition-all ${
                    active
                      ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>
        </div>

        {/* SOURCE PATH */}
        <div className="copg-card rounded-[22px] p-4 space-y-3">
          <div className="text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
            {activeSlot.sourceType === 'file'
              ? 'Source Path'
              : activeSlot.sourceType === 'stream'
                ? 'Network Stream URL'
                : 'Live Webcam / Desktop Feed'}
          </div>

          {activeSlot.sourceType === 'file' ? (
            <>
              {activeSlot.mediaName ? (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-bold text-[var(--text-primary)]">
                      {activeSlot.mediaName}
                    </div>
                    <div className="font-mono-tech mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      {activeSlot.mediaWidth}×{activeSlot.mediaHeight} ·{' '}
                      {formatBytes(activeSlot.mediaSizeBytes)}
                      {activeSlot.mediaType === 'video' && activeSlot.mediaDurationSec > 0
                        ? ` · ${formatDuration(activeSlot.mediaDurationSec)}`
                        : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateActiveSlot({
                        mediaFileId: null,
                        mediaName: '',
                        mediaType: null,
                        mediaUrl: '',
                        mediaWidth: 0,
                        mediaHeight: 0,
                        mediaSizeBytes: 0,
                        mediaDurationSec: 0,
                      })
                    }
                    aria-label="Clear slot source"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] hover:text-rose-500"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-[13px] font-medium text-[var(--text-secondary)]">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  <span>No file selected</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--text-primary)] text-[12px] font-bold tracking-wider text-[var(--bg-surface)] uppercase transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  <Upload className="h-4 w-4" />
                  <span>{uploading ? 'Uploading...' : 'Select File'}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenExifInjector}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] text-[12px] font-bold tracking-wider text-[var(--text-primary)] uppercase transition-colors hover:border-[var(--accent)]"
                >
                  <Frame className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>Frame &amp; EXIF Injector</span>
                </button>
              </div>
            </>
          ) : activeSlot.sourceType === 'stream' ? (
            <div className="space-y-2.5">
              <div className="grid grid-cols-4 gap-1.5">
                {(['hls', 'mjpeg', 'rtsp', 'webrtc'] as CameraStreamProtocol[]).map((proto) => (
                  <button
                    key={proto}
                    type="button"
                    onClick={() => updateActiveSlot({ streamProtocol: proto })}
                    className={`h-8 rounded-xl text-[11px] font-bold uppercase transition-colors ${
                      activeSlot.streamProtocol === proto
                        ? 'text-white'
                        : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                    }`}
                    style={
                      activeSlot.streamProtocol === proto
                        ? { backgroundColor: 'var(--accent)' }
                        : undefined
                    }
                  >
                    {proto}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={activeSlot.streamUrl}
                  onChange={(e) =>
                    updateActiveSlot({ streamUrl: e.target.value, streamStatus: 'idle' })
                  }
                  placeholder="https://example.com/live.m3u8"
                  aria-label="Network stream URL"
                  className="font-mono-tech h-10 min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 text-[12px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={probing}
                  onClick={handleProbeStream}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--text-primary)] px-3 text-[11px] font-bold uppercase text-[var(--bg-surface)] disabled:opacity-60"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>{probing ? '...' : 'Probe'}</span>
                </button>
              </div>
              {activeSlot.streamStatus === 'ok' && (
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    Stream validated
                    {activeSlot.streamLatencyMs !== undefined
                      ? ` · ${activeSlot.streamLatencyMs}ms`
                      : ''}
                  </span>
                </div>
              )}
              {activeSlot.streamStatus === 'error' && (
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-500">
                  <Radio className="h-3.5 w-3.5" />
                  <span>Stream unreachable or invalid URL</span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateCamera((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, liveInputKind: 'webcam' },
                    }));
                    void startLiveCapture('webcam');
                  }}
                  className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-[12px] font-bold transition-colors ${
                    camera.settings.liveInputKind === 'webcam' && liveActive
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  <Video className="h-4 w-4" />
                  <span>Webcam Feed</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateCamera((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, liveInputKind: 'screen' },
                    }));
                    void startLiveCapture('screen');
                  }}
                  className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-[12px] font-bold transition-colors ${
                    camera.settings.liveInputKind === 'screen' && liveActive
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  <Monitor className="h-4 w-4" />
                  <span>Desktop Stream</span>
                </button>
              </div>
              <div className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-zinc-950">
                <video
                  ref={liveVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={`h-full w-full object-cover ${liveActive ? 'block' : 'hidden'}`}
                  style={{ filter: cssFilter, transform: cssTransform }}
                />
                {!liveActive && (
                  <div className="px-4 text-center text-[11.5px] text-zinc-400">
                    {liveError
                      ? liveError
                      : 'Select Webcam or Desktop Stream for low-latency H.264 FLV / TCP feeder preview.'}
                  </div>
                )}
              </div>
              {liveActive && (
                <button
                  type="button"
                  onClick={stopLiveCapture}
                  className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-rose-600 text-[11.5px] font-bold text-white"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Stop Live Feed</span>
                </button>
              )}
            </div>
          )}
        </div>

        <p className="px-1 text-[11px] text-[var(--text-muted)]">
          Imported files are saved on the MaxCam backend and available across all profiles on this device.
        </p>

        {/* SHARED DEVICE FILES */}
        <div>
          <div className="mb-1.5 px-0.5 text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
            Shared Device Files ({camera.sharedFiles.length})
          </div>
          {camera.sharedFiles.length > 0 ? (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {camera.sharedFiles.map((file) => (
                <div
                  key={file.id}
                  className="copg-card inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)]"
                >
                  <button
                    type="button"
                    onClick={() => handleAssignSharedFile(file)}
                    className="max-w-[180px] truncate hover:text-[var(--accent-text)]"
                  >
                    {file.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSharedFile(file)}
                    aria-label={`Delete ${file.name}`}
                    className="text-[var(--text-muted)] hover:text-rose-500"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/50 px-3 py-2 text-[11px] text-[var(--text-muted)]">
              No imported media yet — tap <strong className="text-[var(--text-secondary)]">Select File</strong> or open <strong className="text-[var(--text-secondary)]">Frame &amp; EXIF Injector</strong>.
            </div>
          )}
        </div>

        {/* REAL-TIME CAPTURE SESSION INJECTOR */}
        <div className="copg-card rounded-[22px] p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Film className="h-4 w-4 text-[var(--accent-text)]" />
              <span className="text-[11px] font-bold tracking-wider text-[var(--text-primary)] uppercase">
                Real-Time Capture Session Loop
              </span>
            </div>
            <span
              className={`font-mono-tech rounded-full px-2 py-0.5 text-[10px] font-bold ${
                camera.substitutionActive
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {camera.substitutionActive
                ? `LIVE · #${feederHud.frameIndex}`
                : 'STANDBY PREVIEW'}
            </span>
          </div>

          {/* Live Canvas Frame Feed Surface */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
            <div className="relative mx-auto w-[160px] shrink-0 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#07090d] shadow-inner">
              <canvas
                ref={sessionCanvasRef}
                width={240}
                height={320}
                aria-label="Real-time virtual camera session canvas preview"
                className="block h-[213px] w-[160px]"
              />
            </div>

            <div className="min-w-0 flex-1 space-y-2.5">
              {/* Target Capture Session App */}
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                Target Android Camera Session
                <select
                  value={targetSessionPkg}
                  onChange={(e) =>
                    onUpdateCamera((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, targetSessionPkg: e.target.value },
                    }))
                  }
                  className="font-mono-tech mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 text-[11.5px] font-semibold text-[var(--text-primary)]"
                >
                  {sessionTargets.map((pkgName) => (
                    <option key={pkgName} value={pkgName}>
                      {pkgName}
                    </option>
                  ))}
                </select>
              </label>

              {/* Custom Frame Rate */}
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)]">
                  <span>Custom Frame Rate (1–120 FPS)</span>
                  <span className="font-mono-tech font-bold text-emerald-600 dark:text-emerald-400">
                    {targetFps} FPS
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {[15, 24, 30, 60].map((presetFps) => (
                    <button
                      key={presetFps}
                      type="button"
                      onClick={() =>
                        onUpdateCamera((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            customFps: presetFps,
                            fps:
                              presetFps === 24 || presetFps === 30 || presetFps === 60
                                ? presetFps
                                : prev.settings.fps,
                          },
                        }))
                      }
                      className={`h-8 flex-1 rounded-lg text-[11px] font-bold transition-colors ${
                        targetFps === presetFps
                          ? 'text-white'
                          : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                      }`}
                      style={
                        targetFps === presetFps
                          ? { backgroundColor: 'var(--accent)' }
                          : undefined
                      }
                    >
                      {presetFps}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={targetFps}
                    onChange={(e) => {
                      const next = clampTargetFps(Number(e.target.value));
                      onUpdateCamera((prev) => ({
                        ...prev,
                        settings: { ...prev.settings, customFps: next },
                      }));
                    }}
                    aria-label="Custom FPS numeric input"
                    className="font-mono-tech h-8 w-16 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2 text-center text-[11.5px] font-bold text-[var(--text-primary)]"
                  />
                </div>
              </div>

              {/* Capture Session Timestamps */}
              <div>
                <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>SENSOR_TIMESTAMP Mode</span>
                </div>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface-subtle)] p-1">
                  {(
                    [
                      { id: 'realtime', label: 'Real-time' },
                      { id: 'preserved', label: 'CFR Fixed' },
                      { id: 'custom', label: 'Custom' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        onUpdateCamera((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            timestampMode: m.id,
                            preserveTimestamps: m.id === 'preserved',
                          },
                        }))
                      }
                      className={`h-7 rounded-lg text-[10.5px] font-bold transition-colors ${
                        timestampMode === m.id
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                {timestampMode === 'custom' && (
                  <input
                    type="text"
                    value={camera.settings.customTimestampIso ?? '2026-12-22T12:00:00Z'}
                    onChange={(e) =>
                      onUpdateCamera((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          customTimestampIso: e.target.value,
                        },
                      }))
                    }
                    aria-label="Custom ISO timestamp anchor"
                    className="font-mono-tech mt-1.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 text-[11px] text-[var(--text-primary)]"
                  />
                )}
              </div>

              {/* Loop Static JPEGs toggle */}
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface-subtle)] px-3 py-2">
                <div className="min-w-0">
                  <div className="text-[11.5px] font-semibold text-[var(--text-primary)]">
                    Loop Static JPEGs (Alive Motion)
                  </div>
                  <div className="truncate text-[10px] text-[var(--text-muted)]">
                    Micro-pan &amp; sensor jitter prevents frozen-frame detection
                  </div>
                </div>
                <ToggleSwitch
                  label="Loop static JPEGs with micro motion"
                  checked={loopStaticMotion}
                  onChange={(next) =>
                    onUpdateCamera((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, loopStaticMotion: next },
                    }))
                  }
                />
              </div>

              {/* Live Telemetry Strip */}
              <div className="font-mono-tech flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 text-[10.5px] text-[var(--text-secondary)]">
                <span>PTS: {feederHud.ptsText}</span>
                <span>Frame: #{feederHud.frameIndex}</span>
                <span>Rate: {feederHud.measuredFps} fps</span>
              </div>
            </div>
          </div>
        </div>

        {/* Color & Effects Row */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenColor}
            className="copg-card flex items-center justify-between gap-2 rounded-[20px] p-3 text-left transition-transform active:scale-[0.98]"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <Palette className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-[var(--text-primary)]">Color</div>
                <div className="truncate text-[10px] text-[var(--text-muted)]">
                  Brightness, tone
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          </button>

          <button
            type="button"
            onClick={onOpenEffects}
            className="copg-card flex items-center justify-between gap-2 rounded-[20px] p-3 text-left transition-transform active:scale-[0.98]"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                <Sparkles className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-[var(--text-primary)]">Effects</div>
                <div className="truncate text-[10px] text-[var(--text-muted)]">
                  Grain, motion, gyro
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          </button>
        </div>

        {/* Floating Menu Toggle Card */}
        <div className="copg-card flex items-center justify-between gap-3 rounded-[22px] p-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]">
              <Layers className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-bold text-[var(--text-primary)]">
                  Floating Menu
                </span>
                {camera.floatingMenuOpen && (
                  <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold text-white uppercase">
                    • Live
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">
                {camera.substitutionActive
                  ? 'Draggable overlay & floating ball ready'
                  : 'Open camera control overlay over any screen'}
              </div>
            </div>
          </div>
          <ToggleSwitch
            label="Floating Menu"
            checked={camera.floatingMenuOpen}
            onChange={(next) =>
              onUpdateCamera((prev) => ({
                ...prev,
                floatingMenuOpen: next,
                floatingMinimized: false,
              }))
            }
          />
        </div>

        {/* Camera Settings Button */}
        <button
          type="button"
          onClick={onOpenSettings}
          className="copg-card flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-subtle)]"
        >
          <Settings className="h-4 w-4 text-[var(--text-secondary)]" />
          <span>Camera settings</span>
        </button>

        {/* Primary Substitution Action Button */}
        <button
          type="button"
          onClick={handleToggleSubstitution}
          className={`flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-[13px] font-extrabold tracking-wider text-white uppercase shadow-md transition-all active:scale-[0.99] ${
            camera.substitutionActive ? 'bg-[#b91c1c] hover:bg-[#991b1b]' : ''
          }`}
          style={
            camera.substitutionActive
              ? undefined
              : { backgroundColor: 'var(--accent)' }
          }
        >
          {camera.substitutionActive ? (
            <>
              <Square className="h-4 w-4 fill-current" />
              <span>Stop Substitution</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4 fill-current" />
              <span>Start Substitution</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
