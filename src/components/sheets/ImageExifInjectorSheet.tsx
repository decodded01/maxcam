import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  ColorScheme,
  Map as GoogleMap,
} from '@vis.gl/react-google-maps';
import {
  Camera,
  CheckCircle2,
  Download,
  Frame,
  Image as ImageIcon,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  CameraColorSettings,
  CameraEffectsSettings,
  SharedMediaFile,
  SpoofProfile,
} from '../../types/copg';
import {
  EXIF_DEVICE_PRESETS,
  formatExifDate,
  injectExifIntoJpeg,
  readExifFromJpeg,
  type ExifMetadataInput,
  type ParsedExifSummary,
} from '../../utils/exifInjector';
import { buildCanvasFilterString } from '../../utils/cameraFrameFeeder';
import { BottomSheet, ToggleSwitch } from '../ui/Primitives';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';
const MAP_ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

interface ImageExifInjectorSheetProps {
  open: boolean;
  onClose: () => void;
  activeProfile: SpoofProfile | null;
  sharedFiles: SharedMediaFile[];
  activeSlotMediaUrl?: string;
  activeSlotMediaType?: 'image' | 'video' | null;
  activeSlotMediaName?: string;
  cameraColor: CameraColorSettings;
  cameraEffects: CameraEffectsSettings;
  isDarkTheme: boolean;
  onSaveToCameraLibrary: (file: SharedMediaFile) => void;
  onLog?: (msg: string) => void;
}

const FRAME_COLORS = ['#ffffff', '#0f172a', '#14b8a6', '#5b52e5', '#f59e0b'];

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function uint8ArrayToDownload(bytes: Uint8Array, filename: string) {
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: 'image/jpeg',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ImageExifInjectorSheet({
  open,
  onClose,
  activeProfile,
  sharedFiles,
  activeSlotMediaUrl,
  activeSlotMediaType,
  activeSlotMediaName,
  cameraColor,
  cameraEffects,
  isDarkTheme,
  onSaveToCameraLibrary,
  onLog,
}: ImageExifInjectorSheetProps) {
  const [tab, setTab] = useState<'frame' | 'exif'>('frame');
  const [sourceUrl, setSourceUrl] = useState<string>('');
  const [sourceName, setSourceName] = useState<string>('captured_frame.jpg');
  const [imgDims, setImgDims] = useState<{ w: number; h: number }>({ w: 1080, h: 1440 });

  // Frame styling controls
  const [borderPx, setBorderPx] = useState(18);
  const [borderColor, setBorderColor] = useState('#ffffff');
  const [cornerRadius, setCornerRadius] = useState(16);
  const [captionMode, setCaptionMode] = useState<'none' | 'full' | 'device' | 'custom'>('full');
  const [customCaption, setCustomCaption] = useState('VERIFIED CAPTURE');
  const [bakeCameraGrades, setBakeCameraGrades] = useState(true);

  // Google Maps mini picker toggle
  const [showMapPicker, setShowMapPicker] = useState(false);

  // Binary EXIF tags
  const [exif, setExif] = useState<ExifMetadataInput>(() => ({
    make: activeProfile?.brand || 'Google',
    model: activeProfile?.deviceName || 'Pixel 10 Pro XL',
    software: activeProfile ? `Android ${activeProfile.androidVersion} · ${activeProfile.securityPatch}` : 'Android 16 BP3A.250905.014',
    artist: '',
    copyright: '',
    orientation: 1,
    dateTimeOriginal: formatExifDate(new Date()),
    exposureTimeSec: 1 / 125,
    fNumber: 1.68,
    iso: 100,
    focalLengthMm: 6.9,
    focalLength35mm: 24,
    exposureBiasEv: 0,
    flash: 0,
    whiteBalance: 0,
    width: 1080,
    height: 1440,
    lensMake: activeProfile?.brand || 'Google',
    lensModel: `${activeProfile?.deviceName || 'Pixel 10 Pro XL'} back camera 6.9mm f/1.68`,
    gpsEnabled: true,
    latitude: activeProfile?.identity?.latitude ?? 52.52,
    longitude: activeProfile?.identity?.longitude ?? 13.405,
    altitudeMeters: activeProfile?.identity?.altitude ?? 34,
  }));

  const [verifiedExif, setVerifiedExif] = useState<ParsedExifSummary | null>(null);
  const [outputBytesLen, setOutputBytesLen] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const imageSharedFiles = useMemo(
    () => sharedFiles.filter((f) => f.mediaType === 'image'),
    [sharedFiles]
  );

  const createSampleJpg = () => {
    const c = document.createElement('canvas');
    c.width = 960;
    c.height = 1280;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const grad = ctx.createLinearGradient(0, 0, 960, 1280);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#134e4a');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 960, 1280);

    // Subtle geometric studio pattern
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(480, 540, 80 + i * 48, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(activeProfile?.deviceName || 'Pixel 10 Pro XL', 480, 520);
    ctx.fillStyle = '#5eead4';
    ctx.font = '600 24px ui-monospace, monospace';
    ctx.fillText(`${exif.latitude.toFixed(5)}, ${exif.longitude.toFixed(5)}`, 480, 575);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '500 20px ui-monospace, monospace';
    ctx.fillText(exif.dateTimeOriginal, 480, 620);

    const url = c.toDataURL('image/jpeg', 0.92);
    setSourceUrl(url);
    setSourceName('sample_studio_still.jpg');
    setStatusMessage('Generated 960×1280 sample JPEG');
  };

  // Auto-load sample or active slot image when opening if no source loaded yet
  useEffect(() => {
    if (!open) return;
    if (!sourceUrl) {
      if (activeSlotMediaUrl && activeSlotMediaType === 'image') {
        setSourceUrl(activeSlotMediaUrl);
        setSourceName(activeSlotMediaName || 'slot_image.jpg');
      } else {
        createSampleJpg();
      }
    }
  }, [open]);

  // Render framed composite canvas whenever visual params or source change
  useEffect(() => {
    if (!open || !sourceUrl || !canvasRef.current) return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled || !canvasRef.current) return;
      const srcW = img.naturalWidth || 960;
      const srcH = img.naturalHeight || 1280;
      setImgDims({ w: srcW, h: srcH });
      setExif((prev) => ({ ...prev, width: srcW + borderPx * 2, height: srcH + borderPx * 2 }));

      const captionH = captionMode === 'none' ? 0 : 64;
      const outW = srcW + borderPx * 2;
      const outH = srcH + borderPx * 2 + captionH;
      const canvas = canvasRef.current;
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = borderColor;
      ctx.fillRect(0, 0, outW, outH);

      ctx.save();
      const x = borderPx;
      const y = borderPx;
      const r = Math.min(cornerRadius, srcW / 4, srcH / 4);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + srcW, y, x + srcW, y + srcH, r);
      ctx.arcTo(x + srcW, y + srcH, x, y + srcH, r);
      ctx.arcTo(x, y + srcH, x, y, r);
      ctx.arcTo(x, y, x + srcW, y, r);
      ctx.closePath();
      ctx.clip();

      if (bakeCameraGrades) {
        ctx.filter = buildCanvasFilterString(cameraColor, cameraEffects);
      }
      ctx.drawImage(img, x, y, srcW, srcH);
      ctx.restore();

      if (captionMode !== 'none') {
        const isLightBg =
          borderColor === '#ffffff' || borderColor === '#f59e0b';
        ctx.fillStyle = isLightBg ? '#0f172a' : '#f8fafc';
        ctx.font = `700 ${Math.max(18, Math.round(outW * 0.024))}px ui-monospace, SFMono-Regular, monospace`;
        const leftText =
          captionMode === 'custom'
            ? customCaption
            : `${exif.make} ${exif.model} · f/${exif.fNumber} · ISO ${exif.iso}`;
        ctx.fillText(leftText.slice(0, 56), Math.max(16, borderPx), outH - 24);

        if (captionMode === 'full') {
          ctx.font = `500 ${Math.max(14, Math.round(outW * 0.019))}px ui-monospace, monospace`;
          ctx.textAlign = 'right';
          const rightText = exif.gpsEnabled
            ? `${exif.latitude.toFixed(4)}, ${exif.longitude.toFixed(4)} · ${exif.dateTimeOriginal}`
            : exif.dateTimeOriginal;
          ctx.fillText(rightText, outW - Math.max(16, borderPx), outH - 24);
          ctx.textAlign = 'left';
        }
      }
    };
    img.src = sourceUrl;
    return () => {
      cancelled = true;
    };
  }, [
    open,
    sourceUrl,
    borderPx,
    borderColor,
    cornerRadius,
    captionMode,
    customCaption,
    bakeCameraGrades,
    cameraColor,
    cameraEffects,
    exif.make,
    exif.model,
    exif.fNumber,
    exif.iso,
    exif.gpsEnabled,
    exif.latitude,
    exif.longitude,
    exif.dateTimeOriginal,
  ]);

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSourceUrl(reader.result);
        setSourceName(file.name);
        setStatusMessage(`Loaded ${file.name}`);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSyncFromProfile = () => {
    if (!activeProfile) {
      setStatusMessage('No active Spoof Profile on Home — using current device values');
      return;
    }
    setExif((prev) => ({
      ...prev,
      make: activeProfile.brand,
      model: activeProfile.deviceName,
      software: `Android ${activeProfile.androidVersion} · ${activeProfile.securityPatch}`,
      lensMake: activeProfile.brand,
      lensModel: `${activeProfile.deviceName} wide camera 6.9mm f/${prev.fNumber}`,
      latitude: activeProfile.identity?.latitude ?? prev.latitude,
      longitude: activeProfile.identity?.longitude ?? prev.longitude,
      altitudeMeters: activeProfile.identity?.altitude ?? prev.altitudeMeters,
      gpsEnabled: true,
    }));
    setStatusMessage(`Synced camera & GPS EXIF from ${activeProfile.name}`);
  };

  const handleRandomizeExposure = () => {
    const isos = [50, 100, 160, 200, 400, 800];
    const shutters = [1 / 60, 1 / 125, 1 / 250, 1 / 500, 1 / 1000];
    setExif((prev) => ({
      ...prev,
      dateTimeOriginal: formatExifDate(new Date()),
      iso: isos[Math.floor(Math.random() * isos.length)],
      exposureTimeSec: shutters[Math.floor(Math.random() * shutters.length)],
      latitude: Number((prev.latitude + (Math.random() - 0.5) * 0.004).toFixed(6)),
      longitude: Number((prev.longitude + (Math.random() - 0.5) * 0.004).toFixed(6)),
    }));
    setStatusMessage('Randomized timestamp, exposure & fine GPS coordinates');
  };

  const buildFinalInjectedBytes = (): Uint8Array | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rawDataUrl = canvas.toDataURL('image/jpeg', 0.94);
    const rawBytes = dataUrlToUint8Array(rawDataUrl);
    const injected = injectExifIntoJpeg(rawBytes, {
      ...exif,
      width: canvas.width,
      height: canvas.height,
    });
    const parsed = readExifFromJpeg(injected);
    setVerifiedExif(parsed);
    setOutputBytesLen(injected.length);
    return injected;
  };

  const handleInjectAndVerify = () => {
    const out = buildFinalInjectedBytes();
    if (!out) return;
    setStatusMessage(`Verified APP1 binary EXIF + GPS header (${(out.length / 1024).toFixed(1)} KB)`);
    onLog?.(`EXIF injected into ${sourceName} (${exif.make} ${exif.model})`);
  };

  const handleDownloadJpg = () => {
    const out = buildFinalInjectedBytes();
    if (!out) return;
    const base = sourceName.replace(/\.[^.]+$/, '') || 'maxcam_frame';
    const filename = `${base}_exif.jpg`;
    uint8ArrayToDownload(out, filename);
    setStatusMessage(`Downloaded ${filename}`);
    onLog?.(`Exported framed/EXIF JPEG: ${filename}`);
  };

  const handleSaveToCamera = () => {
    const out = buildFinalInjectedBytes();
    if (!out) return;
    const blob = new Blob([out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer], {
      type: 'image/jpeg',
    });
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const base = sourceName.replace(/\.[^.]+$/, '') || 'maxcam_frame';
      onSaveToCameraLibrary({
        id: `exif-${Date.now()}`,
        name: `${base}_injected.jpg`,
        mediaType: 'image',
        mimeType: 'image/jpeg',
        sizeBytes: out.length,
        width: canvasRef.current?.width ?? imgDims.w,
        height: canvasRef.current?.height ?? imgDims.h,
        url: reader.result,
        createdAt: new Date().toISOString(),
      });
      setStatusMessage('Saved & activated in Virtual Camera slot');
    };
    reader.readAsDataURL(blob);
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Image Frame & Binary EXIF Injector"
      subtitle="Composite a camera frame onto any still JPEG and write real APP1 TIFF/EXIF + GPS tags."
      maxWidthClass="md:max-w-[700px]"
      footer={
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleDownloadJpg}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[13px] font-bold text-[var(--text-primary)]"
          >
            <Download className="h-4 w-4" />
            Download JPG
          </button>
          <button
            type="button"
            onClick={handleSaveToCamera}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-2xl text-[13px] font-bold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Camera className="h-4 w-4" />
            Inject to Camera Slot
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleUploadImage}
          className="hidden"
        />

        {/* Source Picker Row */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-2.5">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--bg-surface)] px-3 text-[12px] font-semibold text-[var(--text-primary)] shadow-xs"
          >
            <Upload className="h-3.5 w-3.5" />
            Load Photo
          </button>
          <button
            type="button"
            onClick={createSampleJpg}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--bg-surface)] px-3 text-[12px] font-semibold text-[var(--text-primary)] shadow-xs"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Sample JPG
          </button>
          {activeSlotMediaUrl && activeSlotMediaType === 'image' && (
            <button
              type="button"
              onClick={() => {
                setSourceUrl(activeSlotMediaUrl);
                setSourceName(activeSlotMediaName || 'slot_image.jpg');
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[var(--bg-surface)] px-3 text-[12px] font-semibold text-[var(--text-primary)] shadow-xs"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Active Slot
            </button>
          )}
          {imageSharedFiles.length > 0 && (
            <select
              value=""
              onChange={(e) => {
                const found = imageSharedFiles.find((f) => f.id === e.target.value);
                if (found) {
                  setSourceUrl(found.url);
                  setSourceName(found.name);
                }
              }}
              aria-label="Choose from shared device images"
              className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-primary)]"
            >
              <option value="">Shared files ({imageSharedFiles.length})</option>
              {imageSharedFiles.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Live Canvas Output Preview */}
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[#0b0e14] p-3">
          <canvas
            ref={canvasRef}
            className="max-h-[240px] w-auto max-w-full rounded-xl object-contain shadow-lg"
          />
          <div className="flex w-full flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tech text-slate-300">
            <span>{sourceName}</span>
            <span>
              {imgDims.w + borderPx * 2}×{imgDims.h + borderPx * 2 + (captionMode === 'none' ? 0 : 64)} px
            </span>
          </div>
        </div>

        {/* Mode Switcher Tabs: Frame vs EXIF Data */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[var(--bg-surface-subtle)] p-1">
          <button
            type="button"
            onClick={() => setTab('frame')}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-bold transition-colors ${
              tab === 'frame'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <Frame className="h-3.5 w-3.5" />
            Frame Composer
          </button>
          <button
            type="button"
            onClick={() => setTab('exif')}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-bold transition-colors ${
              tab === 'exif'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Binary EXIF + GPS
          </button>
        </div>

        {tab === 'frame' ? (
          <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-[12px]">
                <div className="flex justify-between font-semibold text-[var(--text-secondary)]">
                  <span>Frame Border Thickness</span>
                  <span className="font-mono-tech text-[var(--text-primary)]">{borderPx} px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={64}
                  value={borderPx}
                  onChange={(e) => setBorderPx(Number(e.target.value))}
                  className="mt-1.5 w-full accent-teal-500"
                />
              </label>
              <label className="block text-[12px]">
                <div className="flex justify-between font-semibold text-[var(--text-secondary)]">
                  <span>Inner Corner Radius</span>
                  <span className="font-mono-tech text-[var(--text-primary)]">{cornerRadius} px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={48}
                  value={cornerRadius}
                  onChange={(e) => setCornerRadius(Number(e.target.value))}
                  className="mt-1.5 w-full accent-teal-500"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[12px] font-semibold text-[var(--text-secondary)]">Frame Color</div>
                <div className="mt-1.5 flex items-center gap-2">
                  {FRAME_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setBorderColor(hex)}
                      aria-label={`Set border color ${hex}`}
                      className={`h-7 w-7 rounded-full border-2 transition-transform ${
                        borderColor === hex ? 'scale-110 border-teal-500' : 'border-[var(--border-strong)]'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[12px] font-medium text-[var(--text-primary)]">Bake Camera Color/Effects</span>
                <ToggleSwitch
                  label="Bake camera color and effects"
                  checked={bakeCameraGrades}
                  onChange={setBakeCameraGrades}
                />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-[12px] font-semibold text-[var(--text-secondary)]">Frame Caption Stamp</div>
              <div className="grid grid-cols-4 gap-1.5">
                {([
                  ['none', 'None'],
                  ['full', 'Full Telemetry'],
                  ['device', 'Device Only'],
                  ['custom', 'Custom'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCaptionMode(id)}
                    className={`rounded-xl border py-1.5 text-[11px] font-semibold ${
                      captionMode === id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {captionMode === 'custom' && (
                <input
                  type="text"
                  value={customCaption}
                  onChange={(e) => setCustomCaption(e.target.value)}
                  placeholder="Enter custom stamp"
                  className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px] text-[var(--text-primary)]"
                />
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Presets + Sync Actions */}
            <div className="flex flex-wrap gap-1.5">
              {EXIF_DEVICE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    setExif((prev) => ({
                      ...prev,
                      make: preset.make,
                      model: preset.model,
                      lensMake: preset.lensMake,
                      lensModel: preset.lensModel,
                      focalLengthMm: preset.focalLengthMm,
                      focalLength35mm: preset.focalLength35mm,
                      fNumber: preset.fNumber,
                    }))
                  }
                  className={`rounded-xl border px-2.5 py-1 text-[11px] font-semibold ${
                    exif.model === preset.model
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSyncFromProfile}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-[11.5px] font-semibold text-white"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Sync from Active Profile
              </button>
              <button
                type="button"
                onClick={handleRandomizeExposure}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 text-[11.5px] font-semibold text-[var(--text-primary)]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Randomize Optics & Time
              </button>
              <button
                type="button"
                onClick={handleInjectAndVerify}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-[11.5px] font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Verify Binary EXIF
              </button>
            </div>

            {/* IFD0 + Exif SubIFD Fields */}
            <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5 text-[11px] sm:grid-cols-3">
              <label className="block">
                <span className="font-semibold text-[var(--text-secondary)]">Make</span>
                <input
                  type="text"
                  value={exif.make}
                  onChange={(e) => setExif((p) => ({ ...p, make: e.target.value }))}
                  className="mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[var(--text-secondary)]">Model</span>
                <input
                  type="text"
                  value={exif.model}
                  onChange={(e) => setExif((p) => ({ ...p, model: e.target.value }))}
                  className="mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[var(--text-secondary)]">DateTimeOriginal</span>
                <input
                  type="text"
                  value={exif.dateTimeOriginal}
                  onChange={(e) => setExif((p) => ({ ...p, dateTimeOriginal: e.target.value }))}
                  className="font-mono-tech mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px]"
                />
              </label>
              <label className="block col-span-2 sm:col-span-2">
                <span className="font-semibold text-[var(--text-secondary)]">Lens Model</span>
                <input
                  type="text"
                  value={exif.lensModel}
                  onChange={(e) => setExif((p) => ({ ...p, lensModel: e.target.value }))}
                  className="mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[var(--text-secondary)]">ISO</span>
                <input
                  type="number"
                  value={exif.iso}
                  onChange={(e) => setExif((p) => ({ ...p, iso: Number(e.target.value) || 100 }))}
                  className="font-mono-tech mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[var(--text-secondary)]">Aperture (f/)</span>
                <input
                  type="number"
                  step={0.05}
                  value={exif.fNumber}
                  onChange={(e) => setExif((p) => ({ ...p, fNumber: Number(e.target.value) || 1.7 }))}
                  className="font-mono-tech mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[var(--text-secondary)]">Focal (mm)</span>
                <input
                  type="number"
                  step={0.1}
                  value={exif.focalLengthMm}
                  onChange={(e) => setExif((p) => ({ ...p, focalLengthMm: Number(e.target.value) || 6.9 }))}
                  className="font-mono-tech mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-[var(--text-secondary)]">Software</span>
                <input
                  type="text"
                  value={exif.software}
                  onChange={(e) => setExif((p) => ({ ...p, software: e.target.value }))}
                  className="mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
                />
              </label>
            </div>

            {/* GPS IFD + Google Map Coordinate Picker */}
            <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                  <span className="text-[12.5px] font-bold text-[var(--text-primary)]">GPS Sub-IFD Coordinates</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowMapPicker((v) => !v)}
                    className="rounded-xl bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    {showMapPicker ? 'Hide Map' : 'Pick on Google Map'}
                  </button>
                  <ToggleSwitch
                    label="Embed GPS EXIF"
                    checked={exif.gpsEnabled}
                    onChange={(next) => setExif((p) => ({ ...p, gpsEnabled: next }))}
                  />
                </div>
              </div>

              {exif.gpsEnabled && (
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <label className="block">
                    <span className="font-semibold text-[var(--text-secondary)]">Latitude</span>
                    <input
                      type="number"
                      step={0.0001}
                      value={exif.latitude}
                      onChange={(e) => setExif((p) => ({ ...p, latitude: Number(e.target.value) || 0 }))}
                      className="font-mono-tech mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold text-[var(--text-secondary)]">Longitude</span>
                    <input
                      type="number"
                      step={0.0001}
                      value={exif.longitude}
                      onChange={(e) => setExif((p) => ({ ...p, longitude: Number(e.target.value) || 0 }))}
                      className="font-mono-tech mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold text-[var(--text-secondary)]">Altitude (m)</span>
                    <input
                      type="number"
                      step={1}
                      value={exif.altitudeMeters}
                      onChange={(e) => setExif((p) => ({ ...p, altitudeMeters: Number(e.target.value) || 0 }))}
                      className="font-mono-tech mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
                    />
                  </label>
                </div>
              )}

              {showMapPicker && (
                <div className="h-[210px] overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)]">
                  {MAPS_API_KEY ? (
                    <APIProvider apiKey={MAPS_API_KEY} language="en" region="US">
                      <GoogleMap
                        mapId="DEMO_MAP_ID"
                        internalUsageAttributionIds={MAP_ATTRIBUTION_IDS}
                        center={{ lat: exif.latitude, lng: exif.longitude }}
                        defaultZoom={12}
                        colorScheme={isDarkTheme ? ColorScheme.DARK : ColorScheme.LIGHT}
                        gestureHandling="greedy"
                        disableDefaultUI
                        className="h-full w-full"
                        onClick={(e) => {
                          const ll = e.detail.latLng;
                          if (!ll) return;
                          setExif((p) => ({
                            ...p,
                            gpsEnabled: true,
                            latitude: Number(ll.lat.toFixed(6)),
                            longitude: Number(ll.lng.toFixed(6)),
                          }));
                        }}
                      >
                        <AdvancedMarker position={{ lat: exif.latitude, lng: exif.longitude }} />
                      </GoogleMap>
                    </APIProvider>
                  ) : (
                    <div className="flex h-full items-center justify-center px-4 text-center text-[12px] text-[var(--text-secondary)]">
                      Google Maps API key unavailable — enter exact coordinates above.
                    </div>
                  )}
                </div>
              )}
            </div>

            {verifiedExif && (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-[11px]">
                <div className="font-bold text-emerald-700 dark:text-emerald-300">
                  Decoded APP1 Verification ({(outputBytesLen / 1024).toFixed(1)} KB)
                </div>
                <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 font-mono-tech text-[var(--text-primary)]">
                  <span>IFD0 Make/Model: {verifiedExif.make} {verifiedExif.model}</span>
                  <span>ISO {verifiedExif.iso} · f/{verifiedExif.fNumber?.toFixed(2)} · {verifiedExif.exposureTime}</span>
                  <span>DateTime: {verifiedExif.dateTimeOriginal}</span>
                  <span>
                    GPS: {verifiedExif.latitude !== undefined ? `${verifiedExif.latitude}, ${verifiedExif.longitude}` : 'Stripped'}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {statusMessage && (
          <div className="rounded-xl bg-[var(--bg-surface-subtle)] px-3 py-2 text-[11.5px] font-medium text-[var(--text-secondary)]">
            {statusMessage}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
