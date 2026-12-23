import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Info,
  LayoutGrid,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { CPU_MODELS, GPU_MODELS } from '../../data/presets';
import type {
  CoordSystem,
  DeviceProfile,
  HmaPrivacyConfig,
  PackageEntry,
  PackageSpoofConfig,
  ProxyEngineConfig,
} from '../../types/copg';
import {
  countCategorySpoofs,
  countTotalSpoofs,
  generateLuhnImei,
  generateRandomMac,
  generateSsaid,
  generateUuid,
  type SpoofCategoryKey,
} from '../../utils/copgLogic';
import { BottomSheet, ToggleSwitch, WarningTriangle } from '../ui/Primitives';

interface EditPackageSheetProps {
  open: boolean;
  initialPackage: PackageEntry | null;
  isNew: boolean;
  devices: DeviceProfile[];
  proxyNodes: ProxyEngineConfig['nodes'];
  isolatedProfiles: HmaPrivacyConfig['profiles'];
  onClose: () => void;
  onSave: (pkg: PackageEntry) => void;
  onOpenSetLoc: () => void;
}

const APP_PICKER_SUGGESTIONS: { name: string; pkg: string; bg: string; label: string }[] = [
  { name: 'Discord', pkg: 'com.discord', bg: '#5865f2', label: 'DC' },
  { name: 'Telegram', pkg: 'org.telegram.messenger', bg: '#0ea5e9', label: 'TG' },
  { name: 'Twitch', pkg: 'tv.twitch.android.app', bg: '#7c3aed', label: 'TW' },
  { name: 'Minecraft Earth', pkg: 'com.mojang.minecraftearth', bg: '#16a34a', label: 'ME' },
  { name: 'Steam Mobile', pkg: 'com.valvesoftware.android.steam.community', bg: '#1e293b', label: 'ST' },
  { name: 'Bank Jago', pkg: 'com.jago.digitalBanking', bg: '#f59e0b', label: 'JG' },
];

export function EditPackageSheet({
  open,
  initialPackage,
  isNew,
  devices,
  proxyNodes,
  isolatedProfiles,
  onClose,
  onSave,
  onOpenSetLoc,
}: EditPackageSheetProps) {
  const [draft, setDraft] = useState<PackageEntry | null>(initialPackage);
  const [spoofingOpen, setSpoofingOpen] = useState(true);
  const [spoofFilter, setSpoofFilter] = useState('');
  const [expanded, setExpanded] = useState<Record<SpoofCategoryKey, boolean>>({
    identifiers: false,
    hardware: true,
    sim: false,
    network: false,
    location: false,
    system: false,
    webapp: false,
    tweaks: false,
    privacy: false,
  });
  const [showAppPicker, setShowAppPicker] = useState(false);
  const [newPropKey, setNewPropKey] = useState('');
  const [newPropVal, setNewPropVal] = useState('');
  const [validationError, setValidationError] = useState('');

  React.useEffect(() => {
    if (open && initialPackage) {
      setDraft(JSON.parse(JSON.stringify(initialPackage)) as PackageEntry);
      setSpoofFilter('');
      setValidationError('');
      setShowAppPicker(false);
    }
  }, [open, initialPackage]);

  const filterLower = spoofFilter.trim().toLowerCase();

  const visibleMatches = useMemo(() => {
    const matches = (keywords: string) =>
      !filterLower || keywords.toLowerCase().includes(filterLower);
    return {
      identifiers: matches('identifiers android id ssaid imei serial advertising gaid gsf mediadrm'),
      hardware: matches('hardware cpu block gpu stealth full sensor gyro offset camera touchscreen dpi uptime refresh rate hz battery level temperature health charging plugged'),
      sim: matches('sim carrier mcc mnc country iso phone number imsi iccid state cell tower lac cid rssi nr lte wcdma gsm base station'),
      network: matches('network wifi ssid mac bluetooth vpn hide layer java kmod kpm proxy port node scan lan mask'),
      location: matches('location fake gps latitude longitude altitude accuracy coordinates setloc wgs84 gcj02 bd09 gnss satellite drift mock leak anydoor portal'),
      system: matches('system props ro timezone locale security patch clean rom tee simulator verified boot green specter'),
      webapp: matches('web app user agent install source play store screenshot flag_secure corepatch signature zygote isolated data'),
      tweaks: matches('tweaks fps unlock thermal vulkan opengl touch resolution game boost'),
      privacy: matches('privacy hide apps whitelist blacklist folder root module kernel path developer accessibility keyboard dpm launch emulator xposed contacts call logs calendar sms clipboard isolated profile'),
    };
  }, [filterLower]);

  if (!draft) return null;

  const updateSpoof = <K extends keyof PackageSpoofConfig>(key: K, value: PackageSpoofConfig[K]) => {
    setDraft((prev) => (prev ? { ...prev, spoof: { ...prev.spoof, [key]: value } } : prev));
  };

  const toggleCategory = (cat: SpoofCategoryKey) => {
    setExpanded((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const handleSave = () => {
    if (!draft.packageName.trim()) {
      setValidationError('Package name is required (e.g. com.example.app).');
      return;
    }
    if (!draft.displayName.trim()) {
      setValidationError('Display name is required.');
      return;
    }
    onSave({
      ...draft,
      packageName: draft.packageName.trim(),
      displayName: draft.displayName.trim(),
    });
  };

  const renderAccordionHeader = (cat: SpoofCategoryKey, title: string) => {
    const count = countCategorySpoofs(draft.spoof, cat);
    const isOpen = filterLower ? true : expanded[cat];
    return (
      <button
        type="button"
        onClick={() => toggleCategory(cat)}
        aria-expanded={isOpen}
        className="flex min-h-[48px] w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors hover:bg-[var(--bg-surface-subtle)]"
      >
        <span className="text-[14px] font-semibold text-[var(--text-primary)]">{title}</span>
        <div className="flex items-center gap-2">
          {count > 0 && (
            <span
              className="tabular-nums inline-flex h-5 min-w-[20px] items-center justify-center rounded-md px-1.5 text-[11px] font-bold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {count}
            </span>
          )}
          {isOpen ? (
            <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
          )}
        </div>
      </button>
    );
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={isNew ? 'Add Package' : 'Edit Package'}
      maxWidthClass="md:max-w-[580px]"
      bodyClassName="px-5 pb-4"
      footer={
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[14px] font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-subtle)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="h-11 flex-1 rounded-2xl text-[14px] font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Save
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {validationError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-[13px] font-medium text-rose-700 dark:text-rose-300">
            {validationError}
          </div>
        )}

        {/* Package Name + Picker */}
        <div>
          <label className="mb-1.5 block text-[12px] font-semibold text-[var(--text-secondary)]">
            Package Name
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={draft.packageName}
              onChange={(e) => {
                setDraft({ ...draft, packageName: e.target.value });
                setValidationError('');
              }}
              placeholder="com.tencent.tmgp.codev"
              className="font-mono-tech h-11 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowAppPicker((s) => !s)}
              aria-label="Pick from installed apps"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] transition-colors hover:text-[var(--accent-text)]"
            >
              <LayoutGrid className="h-[18px] w-[18px]" />
            </button>
          </div>
          {showAppPicker && (
            <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-2">
              {APP_PICKER_SUGGESTIONS.map((item) => (
                <button
                  key={item.pkg}
                  type="button"
                  onClick={() => {
                    setDraft({
                      ...draft,
                      displayName: item.name,
                      packageName: item.pkg,
                      iconBg: item.bg,
                      iconLabel: item.label,
                    });
                    setShowAppPicker(false);
                  }}
                  className="rounded-xl bg-[var(--bg-surface)] px-2.5 py-2 text-left text-[12px] transition-colors hover:opacity-85"
                >
                  <div className="font-semibold text-[var(--text-primary)]">{item.name}</div>
                  <div className="font-mono-tech truncate text-[10px] text-[var(--text-muted)]">{item.pkg}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Display Name */}
        <div>
          <label className="mb-1.5 block text-[12px] font-semibold text-[var(--text-secondary)]">
            Display Name
          </label>
          <input
            type="text"
            value={draft.displayName}
            onChange={(e) => {
              setDraft({ ...draft, displayName: e.target.value });
              setValidationError('');
            }}
            placeholder="App name"
            className="h-11 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        {/* Device Profile selector */}
        <div>
          <label className="mb-1.5 block text-[12px] font-semibold text-[var(--text-secondary)]">
            Device Profile
          </label>
          <select
            value={draft.deviceProfileId}
            onChange={(e) => setDraft({ ...draft, deviceProfileId: e.target.value })}
            aria-label="Device Profile"
            className="h-11 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 text-[14px] font-medium text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          >
            {devices.map((d) => (
              <option key={d.id} value={d.id} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                {d.name}
              </option>
            ))}
          </select>
        </div>

        {/* Spoofing Section Card — exact layout from image_e18855aa.png & image_297ff05b.png */}
        <div className="overflow-hidden rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <button
            type="button"
            onClick={() => setSpoofingOpen((v) => !v)}
            className="flex min-h-[48px] w-full items-center justify-between px-4 py-3 text-left"
          >
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-bold tracking-wide text-[var(--text-secondary)]">
                Spoofing
              </span>
              {countTotalSpoofs(draft.spoof) > 0 && (
                <span className="tabular-nums text-[12px] font-semibold" style={{ color: 'var(--accent-text)' }}>
                  · {countTotalSpoofs(draft.spoof)} active
                </span>
              )}
            </div>
            {spoofingOpen ? (
              <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
            )}
          </button>

          {spoofingOpen && (
            <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
              {/* Randomize IDs each launch */}
              <div className="flex min-h-[50px] items-center justify-between gap-3 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-medium text-[var(--text-primary)]">
                    Randomize IDs each launch
                  </span>
                  <WarningTriangle />
                </div>
                <ToggleSwitch
                  label="Randomize IDs each launch"
                  checked={draft.spoof.randomizeIdsEachLaunch}
                  onChange={(next) => updateSpoof('randomizeIdsEachLaunch', next)}
                />
              </div>

              {/* Filter spoofs */}
              <div className="px-4 py-2.5">
                <div className="flex items-center gap-2 rounded-xl bg-[var(--bg-surface-subtle)] px-3 py-2">
                  <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={spoofFilter}
                    onChange={(e) => setSpoofFilter(e.target.value)}
                    placeholder="Filter spoofs..."
                    aria-label="Filter spoofs"
                    className="w-full bg-transparent text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                </div>
              </div>

              {/* 1. Identifiers */}
              {visibleMatches.identifiers && (
                <div>
                  {renderAccordionHeader('identifiers', 'Identifiers')}
                  {(expanded.identifiers || Boolean(filterLower)) && (
                    <div className="space-y-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/40 px-4 py-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[13px] font-medium text-[var(--text-primary)]">Android ID / SSAID</span>
                          <ToggleSwitch
                            label="Android ID spoof"
                            checked={draft.spoof.androidIdEnabled}
                            onChange={(next) => updateSpoof('androidIdEnabled', next)}
                          />
                        </div>
                        {draft.spoof.androidIdEnabled && (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={draft.spoof.androidId}
                              onChange={(e) => updateSpoof('androidId', e.target.value)}
                              className="font-mono-tech h-9 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px]"
                            />
                            <button
                              type="button"
                              onClick={() => updateSpoof('androidId', generateSsaid())}
                              aria-label="Generate random SSAID"
                              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--accent-text)]"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[13px] font-medium text-[var(--text-primary)]">Per-app IMEI</span>
                          <ToggleSwitch
                            label="Per-app IMEI"
                            checked={draft.spoof.imeiEnabled}
                            onChange={(next) => updateSpoof('imeiEnabled', next)}
                          />
                        </div>
                        {draft.spoof.imeiEnabled && (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={draft.spoof.imei}
                              onChange={(e) => updateSpoof('imei', e.target.value)}
                              placeholder="358492110482716"
                              className="font-mono-tech h-9 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px]"
                            />
                            <button
                              type="button"
                              onClick={() => updateSpoof('imei', generateLuhnImei())}
                              aria-label="Generate IMEI"
                              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--accent-text)]"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[13px] font-medium text-[var(--text-primary)]">Advertising ID (GAID)</span>
                          <ToggleSwitch
                            label="Per-app Advertising ID"
                            checked={draft.spoof.advertisingIdEnabled}
                            onChange={(next) => updateSpoof('advertisingIdEnabled', next)}
                          />
                        </div>
                        {draft.spoof.advertisingIdEnabled && (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={draft.spoof.advertisingId}
                              onChange={(e) => updateSpoof('advertisingId', e.target.value)}
                              className="font-mono-tech h-9 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() => updateSpoof('advertisingId', generateUuid())}
                              aria-label="Generate GAID"
                              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--accent-text)]"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-medium text-[var(--text-primary)]">Serial Number Spoof</span>
                        <ToggleSwitch
                          label="Serial Number Spoof"
                          checked={draft.spoof.serialEnabled}
                          onChange={(next) => updateSpoof('serialEnabled', next)}
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-medium text-[var(--text-primary)]">GSF ID Spoof</span>
                        <ToggleSwitch
                          label="GSF ID Spoof"
                          checked={draft.spoof.gsfIdEnabled}
                          onChange={(next) => updateSpoof('gsfIdEnabled', next)}
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-medium text-[var(--text-primary)]">MediaDrm Widevine L1</span>
                        <ToggleSwitch
                          label="MediaDrm Widevine"
                          checked={draft.spoof.mediaDrmEnabled}
                          onChange={(next) => updateSpoof('mediaDrmEnabled', next)}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 2. Hardware — exact match to screenshots image_e18855aa.png & image_297ff05b.png */}
              {visibleMatches.hardware && (
                <div>
                  {renderAccordionHeader('hardware', 'Hardware')}
                  {(expanded.hardware || Boolean(filterLower)) && (
                    <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                      {/* CPU Spoof */}
                      <div className="px-4 py-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[14px] font-medium text-[var(--text-primary)]">CPU Spoof</span>
                            <Info className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                          </div>
                          <ToggleSwitch
                            label="CPU Spoof"
                            checked={draft.spoof.cpuSpoof}
                            onChange={(next) => updateSpoof('cpuSpoof', next)}
                          />
                        </div>
                        {draft.spoof.cpuSpoof && (
                          <select
                            value={draft.spoof.cpuModel}
                            onChange={(e) => updateSpoof('cpuModel', e.target.value)}
                            aria-label="CPU Model"
                            className="mt-2.5 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 text-[13px] text-[var(--text-primary)] focus:outline-none"
                          >
                            {CPU_MODELS.map((m) => (
                              <option key={m} value={m} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                                {m}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>

                      {/* Block CPU */}
                      <div className="flex min-h-[50px] items-center justify-between gap-3 px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[14px] font-medium text-[var(--text-primary)]">Block CPU</span>
                          <Info className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                        </div>
                        <ToggleSwitch
                          label="Block CPU"
                          checked={draft.spoof.blockCpu}
                          onChange={(next) => updateSpoof('blockCpu', next)}
                        />
                      </div>

                      {/* GPU Spoof */}
                      <div className="px-4 py-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[14px] font-medium text-[var(--text-primary)]">GPU Spoof</span>
                            <WarningTriangle />
                          </div>
                          <ToggleSwitch
                            label="GPU Spoof"
                            checked={draft.spoof.gpuSpoof}
                            onChange={(next) => updateSpoof('gpuSpoof', next)}
                          />
                        </div>

                        {draft.spoof.gpuSpoof && (
                          <div className="mt-3 space-y-2.5">
                            <div className="flex items-center gap-3">
                              <span className="w-12 shrink-0 text-[12px] font-medium text-[var(--text-secondary)]">
                                Mode
                              </span>
                              <div className="grid flex-1 grid-cols-2 rounded-xl bg-[var(--bg-surface-subtle)] p-1">
                                <button
                                  type="button"
                                  onClick={() => updateSpoof('gpuMode', 'stealth')}
                                  className={`h-8 rounded-lg text-[13px] font-semibold transition-all ${
                                    draft.spoof.gpuMode === 'stealth'
                                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                                      : 'text-[var(--text-secondary)]'
                                  }`}
                                >
                                  Stealth
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateSpoof('gpuMode', 'full')}
                                  className={`inline-flex h-8 items-center justify-center gap-1 rounded-lg text-[13px] font-semibold transition-all ${
                                    draft.spoof.gpuMode === 'full'
                                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                                      : 'text-[var(--text-secondary)]'
                                  }`}
                                >
                                  <span>Full</span>
                                  <WarningTriangle />
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <span className="w-16 shrink-0 text-[12px] font-medium text-[var(--text-secondary)]">
                                GPU Model
                              </span>
                              <select
                                value={draft.spoof.gpuModel}
                                onChange={(e) => updateSpoof('gpuModel', e.target.value)}
                                aria-label="GPU Model"
                                className="h-9 min-w-0 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] focus:outline-none"
                              >
                                {GPU_MODELS.map((g) => (
                                  <option key={g} value={g} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                                    {g}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Sensor Spoof */}
                      <div className="flex min-h-[50px] items-center justify-between gap-3 px-4 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[14px] font-medium text-[var(--text-primary)]">Sensor Spoof</span>
                          <WarningTriangle />
                        </div>
                        <ToggleSwitch
                          label="Sensor Spoof"
                          checked={draft.spoof.sensorSpoof}
                          onChange={(next) => updateSpoof('sensorSpoof', next)}
                        />
                      </div>

                      {/* Gyro Offset (GyroHook) */}
                      <div className="px-4 py-2.5">
                        <div className="flex min-h-[38px] items-center justify-between gap-3">
                          <div>
                            <div className="text-[14px] font-medium text-[var(--text-primary)]">Gyroscope Offset</div>
                            <div className="text-[11px] text-[var(--text-muted)]">Per-app X / Y / Z drift calibration (GyroHook)</div>
                          </div>
                          <ToggleSwitch
                            label="Gyroscope Offset"
                            checked={draft.spoof.gyroOffsetEnabled}
                            onChange={(next) => updateSpoof('gyroOffsetEnabled', next)}
                          />
                        </div>
                        {draft.spoof.gyroOffsetEnabled && (
                          <div className="mt-2.5 space-y-2 rounded-2xl bg-[var(--bg-surface-subtle)]/70 p-3">
                            {(
                              [
                                { key: 'gyroX' as const, label: 'Axis X' },
                                { key: 'gyroY' as const, label: 'Axis Y' },
                                { key: 'gyroZ' as const, label: 'Axis Z' },
                              ] as const
                            ).map((axis) => (
                              <div key={axis.key} className="flex items-center gap-2.5 text-[12px]">
                                <span className="w-12 shrink-0 font-medium text-[var(--text-secondary)]">{axis.label}</span>
                                <input
                                  type="range"
                                  min={-1.5}
                                  max={1.5}
                                  step={0.01}
                                  value={draft.spoof[axis.key]}
                                  onChange={(e) => updateSpoof(axis.key, Number(e.target.value))}
                                  aria-label={`Gyro ${axis.label}`}
                                  className="h-2 flex-1 cursor-pointer accent-[var(--accent)]"
                                />
                                <span className="font-mono-tech w-12 text-right font-semibold text-[var(--text-primary)]">
                                  {draft.spoof[axis.key].toFixed(2)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Camera & Touchscreen Spoof (HideMyEmulator) */}
                      <div className="flex min-h-[50px] items-center justify-between gap-3 px-4 py-2.5">
                        <div>
                          <div className="text-[14px] font-medium text-[var(--text-primary)]">Camera Specs Spoof</div>
                          <div className="text-[11px] text-[var(--text-muted)]">Report hardware Camera2 characteristics</div>
                        </div>
                        <ToggleSwitch
                          label="Camera Specs Spoof"
                          checked={draft.spoof.cameraSpoof}
                          onChange={(next) => updateSpoof('cameraSpoof', next)}
                        />
                      </div>

                      <div className="flex min-h-[50px] items-center justify-between gap-3 px-4 py-2.5">
                        <div>
                          <div className="text-[14px] font-medium text-[var(--text-primary)]">Touchscreen Input Spoof</div>
                          <div className="text-[11px] text-[var(--text-muted)]">Mask virtual/emulator touch digitizer</div>
                        </div>
                        <ToggleSwitch
                          label="Touchscreen Input Spoof"
                          checked={draft.spoof.touchscreenSpoof}
                          onChange={(next) => updateSpoof('touchscreenSpoof', next)}
                        />
                      </div>

                      {/* Display DPI Spoof (Guise) */}
                      <div className="px-4 py-2.5">
                        <div className="flex min-h-[38px] items-center justify-between gap-3">
                          <div>
                            <div className="text-[14px] font-medium text-[var(--text-primary)]">Spoof Display DPI</div>
                            <div className="text-[11px] text-[var(--text-muted)]">Override per-app density (Guise)</div>
                          </div>
                          <ToggleSwitch
                            label="Spoof Display DPI"
                            checked={draft.spoof.spoofDpi}
                            onChange={(next) => updateSpoof('spoofDpi', next)}
                          />
                        </div>
                        {draft.spoof.spoofDpi && (
                          <div className="mt-2 flex items-center gap-2 text-[12px]">
                            <span className="text-[var(--text-secondary)]">Density (dpi)</span>
                            <input
                              type="number"
                              min={120}
                              max={640}
                              value={draft.spoof.dpi}
                              onChange={(e) => updateSpoof('dpi', Number(e.target.value) || 440)}
                              aria-label="Spoofed DPI"
                              className="font-mono-tech h-8 w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2 text-right"
                            />
                            <div className="flex flex-1 justify-end gap-1">
                              {[320, 420, 480, 560].map((v) => (
                                <button
                                  key={v}
                                  type="button"
                                  onClick={() => updateSpoof('dpi', v)}
                                  className="rounded-md bg-[var(--bg-surface-subtle)] px-2 py-1 text-[10px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                >
                                  {v}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Fake Uptime */}
                      <div className="px-4 py-2.5">
                        <div className="flex min-h-[38px] items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[14px] font-medium text-[var(--text-primary)]">Fake Uptime</span>
                            <WarningTriangle />
                          </div>
                          <ToggleSwitch
                            label="Fake Uptime"
                            checked={draft.spoof.fakeUptime}
                            onChange={(next) => updateSpoof('fakeUptime', next)}
                          />
                        </div>
                        {draft.spoof.fakeUptime && (
                          <div className="mt-2 flex items-center gap-2 text-[12px]">
                            <span className="text-[var(--text-secondary)]">Offset (minutes)</span>
                            <input
                              type="number"
                              min={1}
                              value={draft.spoof.uptimeMinutes}
                              onChange={(e) => updateSpoof('uptimeMinutes', Number(e.target.value) || 0)}
                              className="font-mono-tech h-8 w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2 text-right"
                            />
                          </div>
                        )}
                      </div>

                      {/* Spoof Refresh Rate */}
                      <div className="px-4 py-2.5">
                        <div className="flex min-h-[38px] items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[14px] font-medium text-[var(--text-primary)]">Spoof Refresh Rate</span>
                            <WarningTriangle />
                          </div>
                          <ToggleSwitch
                            label="Spoof Refresh Rate"
                            checked={draft.spoof.spoofRefreshRate}
                            onChange={(next) => updateSpoof('spoofRefreshRate', next)}
                          />
                        </div>
                        {draft.spoof.spoofRefreshRate && (
                          <div className="mt-2 flex gap-1.5">
                            {[60, 90, 120, 144, 165].map((hz) => (
                              <button
                                key={hz}
                                type="button"
                                onClick={() => updateSpoof('refreshRate', hz)}
                                className={`h-8 flex-1 rounded-lg text-[12px] font-semibold transition-colors ${
                                  draft.spoof.refreshRate === hz
                                    ? 'text-white'
                                    : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                                }`}
                                style={draft.spoof.refreshRate === hz ? { backgroundColor: 'var(--accent)' } : undefined}
                              >
                                {hz}Hz
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Battery Spoof (Level, Temperature, Health, Charging Status) */}
                      <div className="px-4 py-3">
                        <div className="flex min-h-[38px] items-center justify-between gap-3">
                          <div>
                            <div className="text-[14px] font-medium text-[var(--text-primary)]">Battery Spoof</div>
                            <div className="text-[11px] text-[var(--text-muted)]">
                              Override level, temperature, health &amp; charging state
                            </div>
                          </div>
                          <ToggleSwitch
                            label="Battery Spoof"
                            checked={draft.spoof.batterySpoof}
                            onChange={(next) => updateSpoof('batterySpoof', next)}
                          />
                        </div>

                        {draft.spoof.batterySpoof && (
                          <div className="mt-3 space-y-3 rounded-2xl bg-[var(--bg-surface-subtle)]/70 p-3.5">
                            {/* Level */}
                            <div>
                              <div className="mb-1 flex items-center justify-between text-[12px]">
                                <span className="font-medium text-[var(--text-secondary)]">Battery Level</span>
                                <span className="font-mono-tech font-semibold text-[var(--text-primary)]">
                                  {draft.spoof.batteryLevel}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min={1}
                                max={100}
                                value={draft.spoof.batteryLevel}
                                onChange={(e) => updateSpoof('batteryLevel', Number(e.target.value))}
                                aria-label="Battery Level"
                                className="h-2 w-full cursor-pointer accent-[var(--accent)]"
                              />
                            </div>

                            {/* Temperature */}
                            <div>
                              <div className="mb-1 flex items-center justify-between text-[12px]">
                                <span className="font-medium text-[var(--text-secondary)]">Temperature</span>
                                <span className="font-mono-tech font-semibold text-[var(--text-primary)]">
                                  {draft.spoof.batteryTemperature.toFixed(1)}°C ({Math.round(draft.spoof.batteryTemperature * 10)})
                                </span>
                              </div>
                              <input
                                type="range"
                                min={-5}
                                max={65}
                                step={0.5}
                                value={draft.spoof.batteryTemperature}
                                onChange={(e) => updateSpoof('batteryTemperature', Number(e.target.value))}
                                aria-label="Battery Temperature"
                                className="h-2 w-full cursor-pointer accent-[var(--accent)]"
                              />
                            </div>

                            {/* Health & Status */}
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                              <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                                Health
                                <select
                                  value={draft.spoof.batteryHealth}
                                  onChange={(e) =>
                                    updateSpoof('batteryHealth', e.target.value as PackageSpoofConfig['batteryHealth'])
                                  }
                                  aria-label="Battery Health"
                                  className="mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] focus:outline-none"
                                >
                                  <option value="good">Good</option>
                                  <option value="overheat">Overheat</option>
                                  <option value="cold">Cold</option>
                                  <option value="over_voltage">Over Voltage</option>
                                  <option value="dead">Dead</option>
                                  <option value="unspecified_failure">Failure</option>
                                </select>
                              </label>

                              <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                                Status
                                <select
                                  value={draft.spoof.batteryStatus}
                                  onChange={(e) =>
                                    updateSpoof('batteryStatus', e.target.value as PackageSpoofConfig['batteryStatus'])
                                  }
                                  aria-label="Battery Status"
                                  className="mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] focus:outline-none"
                                >
                                  <option value="discharging">Discharging</option>
                                  <option value="charging">Charging</option>
                                  <option value="full">Full</option>
                                  <option value="not_charging">Not Charging</option>
                                </select>
                              </label>

                              <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                                Plugged
                                <select
                                  value={draft.spoof.batteryPlugged}
                                  onChange={(e) =>
                                    updateSpoof('batteryPlugged', e.target.value as PackageSpoofConfig['batteryPlugged'])
                                  }
                                  aria-label="Battery Plugged Source"
                                  className="mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] focus:outline-none"
                                >
                                  <option value="none">None</option>
                                  <option value="ac">AC</option>
                                  <option value="usb">USB</option>
                                  <option value="wireless">Wireless</option>
                                </select>
                              </label>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 3. SIM & Carrier */}
              {visibleMatches.sim && (
                <div>
                  {renderAccordionHeader('sim', 'SIM & Carrier')}
                  {(expanded.sim || Boolean(filterLower)) && (
                    <div className="space-y-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/40 px-4 py-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-medium text-[var(--text-primary)]">Spoof SIM &amp; Carrier</span>
                        <ToggleSwitch
                          label="Spoof SIM and Carrier"
                          checked={draft.spoof.simSpoof}
                          onChange={(next) => updateSpoof('simSpoof', next)}
                        />
                      </div>
                      {draft.spoof.simSpoof && (
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              value={draft.spoof.carrierName}
                              onChange={(e) => updateSpoof('carrierName', e.target.value)}
                              placeholder="Carrier name"
                              className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px]"
                            />
                            <input
                              type="text"
                              value={draft.spoof.mccMnc}
                              onChange={(e) => updateSpoof('mccMnc', e.target.value)}
                              placeholder="MCC/MNC (310260)"
                              className="font-mono-tech h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px]"
                            />
                            <input
                              type="text"
                              value={draft.spoof.countryIso}
                              onChange={(e) => updateSpoof('countryIso', e.target.value)}
                              placeholder="Country ISO (us)"
                              className="font-mono-tech h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px]"
                            />
                            <input
                              type="text"
                              value={draft.spoof.phoneNumber}
                              onChange={(e) => updateSpoof('phoneNumber', e.target.value)}
                              placeholder="Phone number"
                              className="font-mono-tech h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px]"
                            />
                            <input
                              type="text"
                              value={draft.spoof.imsi}
                              onChange={(e) => updateSpoof('imsi', e.target.value)}
                              placeholder="IMSI (310260...)"
                              className="font-mono-tech h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px]"
                            />
                            <input
                              type="text"
                              value={draft.spoof.iccid}
                              onChange={(e) => updateSpoof('iccid', e.target.value)}
                              placeholder="ICCID (8901...)"
                              className="font-mono-tech h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px]"
                            />
                          </div>
                          <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                            SIM State
                            <select
                              value={draft.spoof.simState}
                              onChange={(e) => updateSpoof('simState', e.target.value as PackageSpoofConfig['simState'])}
                              className="mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-primary)]"
                            >
                              <option value="ready">Ready</option>
                              <option value="absent">Absent</option>
                              <option value="unknown">Unknown</option>
                            </select>
                          </label>
                        </div>
                      )}

                      <div className="border-t border-[var(--border-subtle)] pt-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-[13px] font-medium text-[var(--text-primary)]">Cell Tower / Base Station Spoof</div>
                            <div className="text-[11px] text-[var(--text-muted)]">Portal / Guise LAC, CID, RSSI &amp; radio override</div>
                          </div>
                          <ToggleSwitch
                            label="Cell Tower Spoof"
                            checked={draft.spoof.cellSpoof}
                            onChange={(next) => updateSpoof('cellSpoof', next)}
                          />
                        </div>
                        {draft.spoof.cellSpoof && (
                          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                            <label className="text-[11px] text-[var(--text-secondary)]">
                              LAC
                              <input
                                type="number"
                                value={draft.spoof.cellLac}
                                onChange={(e) => updateSpoof('cellLac', Number(e.target.value) || 0)}
                                className="font-mono-tech mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px]"
                              />
                            </label>
                            <label className="text-[11px] text-[var(--text-secondary)]">
                              Cell ID (CID)
                              <input
                                type="number"
                                value={draft.spoof.cellCid}
                                onChange={(e) => updateSpoof('cellCid', Number(e.target.value) || 0)}
                                className="font-mono-tech mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px]"
                              />
                            </label>
                            <label className="text-[11px] text-[var(--text-secondary)]">
                              RSSI (dBm)
                              <input
                                type="number"
                                value={draft.spoof.cellRssiDbm}
                                onChange={(e) => updateSpoof('cellRssiDbm', Number(e.target.value) || -75)}
                                className="font-mono-tech mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px]"
                              />
                            </label>
                            <label className="text-[11px] text-[var(--text-secondary)]">
                              Radio Type
                              <select
                                value={draft.spoof.cellRadioType}
                                onChange={(e) =>
                                  updateSpoof('cellRadioType', e.target.value as PackageSpoofConfig['cellRadioType'])
                                }
                                className="mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-primary)]"
                              >
                                <option value="NR">5G NR</option>
                                <option value="LTE">4G LTE</option>
                                <option value="WCDMA">3G WCDMA</option>
                                <option value="GSM">2G GSM</option>
                              </select>
                            </label>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 4. Network */}
              {visibleMatches.network && (
                <div>
                  {renderAccordionHeader('network', 'Network')}
                  {(expanded.network || Boolean(filterLower)) && (
                    <div className="space-y-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/40 px-4 py-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-medium text-[var(--text-primary)]">WiFi &amp; Bluetooth MAC Spoof</span>
                        <ToggleSwitch
                          label="WiFi MAC Spoof"
                          checked={draft.spoof.wifiSpoof}
                          onChange={(next) => updateSpoof('wifiSpoof', next)}
                        />
                      </div>
                      {draft.spoof.wifiSpoof && (
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={draft.spoof.wifiMac}
                              onChange={(e) => updateSpoof('wifiMac', e.target.value)}
                              className="font-mono-tech h-9 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px]"
                            />
                            <button
                              type="button"
                              onClick={() => updateSpoof('wifiMac', generateRandomMac())}
                              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                              aria-label="Randomize WiFi MAC"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={draft.spoof.wifiSsid}
                            onChange={(e) => updateSpoof('wifiSsid', e.target.value)}
                            placeholder="WiFi SSID"
                            className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px]"
                          />
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-[13px] font-medium text-[var(--text-primary)]">Hide VPN from this app</div>
                          <div className="text-[11px] text-[var(--text-muted)]">App-level interface mask (kernel GKI2 layer is under Device → Network)</div>
                        </div>
                        <ToggleSwitch
                          label="Hide VPN from this app"
                          checked={draft.spoof.hideVpn}
                          onChange={(next) => updateSpoof('hideVpn', next)}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-[13px] font-medium text-[var(--text-primary)]">Hide local proxy ports</div>
                            <div className="text-[11px] text-[var(--text-muted)]">Blocks Clash, V2Ray, Tor local port probes</div>
                          </div>
                          <ToggleSwitch
                            label="Hide local proxy ports"
                            checked={draft.spoof.hideLocalProxyPorts}
                            onChange={(next) => updateSpoof('hideLocalProxyPorts', next)}
                          />
                        </div>
                        {draft.spoof.hideLocalProxyPorts && (
                          <input
                            type="text"
                            value={draft.spoof.blockedPorts}
                            onChange={(e) => updateSpoof('blockedPorts', e.target.value)}
                            className="font-mono-tech h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[11px]"
                          />
                        )}
                      </div>

                      <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                        Assigned Proxy Node (Magic V2Ray · sing-box · Kasumi)
                        <select
                          value={draft.spoof.assignedProxyNodeId}
                          onChange={(e) => updateSpoof('assignedProxyNodeId', e.target.value)}
                          aria-label="Assigned Proxy Node"
                          className="mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-primary)]"
                        >
                          <option value="">Direct (No Proxy Node)</option>
                          {proxyNodes.map((n) => (
                            <option key={n.id} value={n.id}>
                              {n.name} ({n.protocol.toUpperCase()} · {n.latencyMs}ms)
                            </option>
                          ))}
                        </select>
                      </label>

                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-[13px] font-medium text-[var(--text-primary)]">Mask Wi-Fi scan results</div>
                          <div className="text-[11px] text-[var(--text-muted)]">Hide nearby APs &amp; BSSIDs (HideMyAndroid)</div>
                        </div>
                        <ToggleSwitch
                          label="Mask Wi-Fi scan results"
                          checked={draft.spoof.maskWifiScans}
                          onChange={(next) => updateSpoof('maskWifiScans', next)}
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-[13px] font-medium text-[var(--text-primary)]">Mask LAN / ARP discovery</div>
                          <div className="text-[11px] text-[var(--text-muted)]">Block local subnet neighbor probing</div>
                        </div>
                        <ToggleSwitch
                          label="Mask LAN scan"
                          checked={draft.spoof.maskLanScans}
                          onChange={(next) => updateSpoof('maskLanScans', next)}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 5. Location (Video 2 SetLoc) */}
              {visibleMatches.location && (
                <div>
                  {renderAccordionHeader('location', 'Location')}
                  {(expanded.location || Boolean(filterLower)) && (
                    <div className="space-y-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/40 px-4 py-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-[13px] font-medium text-[var(--text-primary)]">Enable fake location</div>
                          <div className="text-[11px] text-[var(--text-muted)]">Fake GPS sent only to this app</div>
                        </div>
                        <ToggleSwitch
                          label="Enable fake location"
                          checked={draft.spoof.fakeLocation}
                          onChange={(next) => updateSpoof('fakeLocation', next)}
                        />
                      </div>
                      {draft.spoof.fakeLocation && (
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 gap-2">
                            <label className="text-[11px] text-[var(--text-secondary)]">
                              Latitude
                              <input
                                type="number"
                                step="0.0001"
                                value={draft.spoof.latitude}
                                onChange={(e) => updateSpoof('latitude', Number(e.target.value))}
                                className="font-mono-tech mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-primary)]"
                              />
                            </label>
                            <label className="text-[11px] text-[var(--text-secondary)]">
                              Longitude
                              <input
                                type="number"
                                step="0.0001"
                                value={draft.spoof.longitude}
                                onChange={(e) => updateSpoof('longitude', Number(e.target.value))}
                                className="font-mono-tech mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-primary)]"
                              />
                            </label>
                            <label className="text-[11px] text-[var(--text-secondary)]">
                              Altitude (m)
                              <input
                                type="number"
                                value={draft.spoof.altitude}
                                onChange={(e) => updateSpoof('altitude', Number(e.target.value) || 0)}
                                className="font-mono-tech mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-primary)]"
                              />
                            </label>
                            <label className="text-[11px] text-[var(--text-secondary)]">
                              Accuracy (m)
                              <input
                                type="number"
                                step="0.5"
                                value={draft.spoof.accuracy}
                                onChange={(e) => updateSpoof('accuracy', Number(e.target.value) || 3)}
                                className="font-mono-tech mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-primary)]"
                              />
                            </label>
                          </div>

                          <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                            Coordinate System (AnyDoor)
                            <select
                              value={draft.spoof.coordSystem}
                              onChange={(e) => updateSpoof('coordSystem', e.target.value as CoordSystem)}
                              className="mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-primary)]"
                            >
                              <option value="WGS84">WGS-84 (GPS / Google Maps Global)</option>
                              <option value="GCJ02">GCJ-02 (Mars / Amap / Tencent)</option>
                              <option value="BD09">BD-09 (Baidu Maps)</option>
                            </select>
                          </label>

                          <div>
                            <div className="mb-1 flex items-center justify-between text-[11px]">
                              <span className="font-medium text-[var(--text-secondary)]">GNSS Satellites (Portal)</span>
                              <span className="font-mono-tech font-semibold text-[var(--text-primary)]">
                                {draft.spoof.gnssSatellites}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={4}
                              max={32}
                              value={draft.spoof.gnssSatellites}
                              onChange={(e) => updateSpoof('gnssSatellites', Number(e.target.value))}
                              aria-label="GNSS Satellites"
                              className="h-2 w-full cursor-pointer accent-[var(--accent)]"
                            />
                          </div>

                          <div>
                            <div className="mb-1 flex items-center justify-between text-[11px]">
                              <span className="font-medium text-[var(--text-secondary)]">Random Drift Radius</span>
                              <span className="font-mono-tech font-semibold text-[var(--text-primary)]">
                                {draft.spoof.driftRadiusMeters}m
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={25}
                              step={1}
                              value={draft.spoof.driftRadiusMeters}
                              onChange={(e) => updateSpoof('driftRadiusMeters', Number(e.target.value))}
                              aria-label="Drift Radius"
                              className="h-2 w-full cursor-pointer accent-[var(--accent)]"
                            />
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-[12px] font-medium text-[var(--text-primary)]">Strip mock location flag</span>
                            <ToggleSwitch
                              label="Strip mock flag"
                              checked={draft.spoof.stripMockFlag}
                              onChange={(next) => updateSpoof('stripMockFlag', next)}
                            />
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[12px] font-medium text-[var(--text-primary)]">Block cell/Wi-Fi location leaks</span>
                            <ToggleSwitch
                              label="Block location leaks"
                              checked={draft.spoof.blockLocationLeaks}
                              onChange={(next) => updateSpoof('blockLocationLeaks', next)}
                            />
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={onOpenSetLoc}
                        className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[12px] font-semibold text-[var(--accent-text)] transition-colors hover:opacity-90"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        <span>Pick Coordinates on Google Maps</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* 6. System & Props */}
              {visibleMatches.system && (
                <div>
                  {renderAccordionHeader('system', 'System & Props')}
                  {(expanded.system || Boolean(filterLower)) && (
                    <div className="space-y-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/40 px-4 py-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-medium text-[var(--text-primary)]">Spoof Security Patch</span>
                        <ToggleSwitch
                          label="Spoof Security Patch"
                          checked={draft.spoof.spoofSecurityPatch}
                          onChange={(next) => updateSpoof('spoofSecurityPatch', next)}
                        />
                      </div>
                      {draft.spoof.spoofSecurityPatch && (
                        <input
                          type="text"
                          value={draft.spoof.securityPatch}
                          onChange={(e) => updateSpoof('securityPatch', e.target.value)}
                          placeholder="2026-11-05"
                          className="font-mono-tech h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px]"
                        />
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-medium text-[var(--text-primary)]">Custom ro.* Props</span>
                        <ToggleSwitch
                          label="Custom Props"
                          checked={draft.spoof.customPropsEnabled}
                          onChange={(next) => updateSpoof('customPropsEnabled', next)}
                        />
                      </div>
                      {draft.spoof.customPropsEnabled && (
                        <div className="space-y-2">
                          {draft.spoof.customProps.map((prop, idx) => (
                            <div key={`${prop.key}-${idx}`} className="flex items-center gap-2 text-[12px]">
                              <span className="font-mono-tech flex-1 truncate rounded-lg bg-[var(--bg-surface)] px-2.5 py-1.5">
                                {prop.key}={prop.value}
                              </span>
                              <button
                                type="button"
                                aria-label={`Remove ${prop.key}`}
                                onClick={() =>
                                  updateSpoof(
                                    'customProps',
                                    draft.spoof.customProps.filter((_, i) => i !== idx)
                                  )
                                }
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={newPropKey}
                              onChange={(e) => setNewPropKey(e.target.value)}
                              placeholder="ro.product.model"
                              className="font-mono-tech h-8 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px]"
                            />
                            <input
                              type="text"
                              value={newPropVal}
                              onChange={(e) => setNewPropVal(e.target.value)}
                              placeholder="Value"
                              className="font-mono-tech h-8 w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!newPropKey.trim()) return;
                                updateSpoof('customProps', [
                                  ...draft.spoof.customProps,
                                  { key: newPropKey.trim(), value: newPropVal.trim() },
                                ]);
                                setNewPropKey('');
                                setNewPropVal('');
                              }}
                              aria-label="Add custom prop"
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-white"
                              style={{ backgroundColor: 'var(--accent)' }}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-medium text-[var(--text-primary)]">Spoof App Timezone</span>
                        <ToggleSwitch
                          label="Spoof App Timezone"
                          checked={draft.spoof.spoofTimezone}
                          onChange={(next) => updateSpoof('spoofTimezone', next)}
                        />
                      </div>
                      {draft.spoof.spoofTimezone && (
                        <input
                          type="text"
                          value={draft.spoof.timezone}
                          onChange={(e) => updateSpoof('timezone', e.target.value)}
                          placeholder="Europe/Berlin"
                          className="font-mono-tech h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px]"
                        />
                      )}

                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-medium text-[var(--text-primary)]">Spoof App Locale</span>
                        <ToggleSwitch
                          label="Spoof App Locale"
                          checked={draft.spoof.spoofLocale}
                          onChange={(next) => updateSpoof('spoofLocale', next)}
                        />
                      </div>
                      {draft.spoof.spoofLocale && (
                        <input
                          type="text"
                          value={draft.spoof.locale}
                          onChange={(e) => updateSpoof('locale', e.target.value)}
                          placeholder="de-DE"
                          className="font-mono-tech h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12px]"
                        />
                      )}

                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
                        Kernel hooks (TEESimulator, Verified Boot green, ROM cleaner &amp; VFS) apply globally under <strong className="text-[var(--text-primary)]">Device</strong>.
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 7. Web & App */}
              {visibleMatches.webapp && (
                <div>
                  {renderAccordionHeader('webapp', 'Web & App')}
                  {(expanded.webapp || Boolean(filterLower)) && (
                    <div className="space-y-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/40 px-4 py-3">
                      {[
                        { key: 'fakeInstallSource' as const, label: 'Fake installation source', desc: 'Appear installed from Google Play with real signature' },
                        { key: 'fakeSystemAppsToo' as const, label: 'Fake system apps too', desc: 'System apps appear installed from nothing' },
                        { key: 'excludeFromPlayStore' as const, label: 'Exclude from Play Store', desc: 'Turn on if unavailable on Google Play' },
                        { key: 'allowScreenshots' as const, label: 'Allow screenshots (FLAG_SECURE)', desc: 'Enable screenshots & recording for this app' },
                        { key: 'bypassSignatureChecks' as const, label: 'Bypass signature checks (CorePatch)', desc: 'Skip signature & downgrade checks on install' },
                        { key: 'blockIsolatedProcesses' as const, label: 'Block ALL isolated processes', desc: 'Blocks anti-tamper isolated checks' },
                        { key: 'excludeFromDataIsolation' as const, label: 'Exclude from data isolation', desc: 'Turn off vold data isolation for this app' },
                      ].map((row) => (
                        <div key={row.key} className="flex items-center justify-between gap-3">
                          <div>
                            <div className="text-[13px] font-medium text-[var(--text-primary)]">{row.label}</div>
                            <div className="text-[11px] text-[var(--text-muted)]">{row.desc}</div>
                          </div>
                          <ToggleSwitch
                            label={row.label}
                            checked={Boolean(draft.spoof[row.key])}
                            onChange={(next) => updateSpoof(row.key, next)}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 8. Tweaks */}
              {visibleMatches.tweaks && (
                <div>
                  {renderAccordionHeader('tweaks', 'Tweaks')}
                  {(expanded.tweaks || Boolean(filterLower)) && (
                    <div className="space-y-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/40 px-4 py-3">
                      <div>
                        <div className="mb-1.5 text-[13px] font-medium text-[var(--text-primary)]">FPS Unlock Target</div>
                        <div className="flex gap-1.5">
                          {[0, 60, 90, 120, 144].map((fps) => (
                            <button
                              key={fps}
                              type="button"
                              onClick={() => updateSpoof('fpsUnlock', fps)}
                              className={`h-8 flex-1 rounded-lg text-[12px] font-semibold ${
                                draft.spoof.fpsUnlock === fps
                                  ? 'text-white'
                                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                              }`}
                              style={draft.spoof.fpsUnlock === fps ? { backgroundColor: 'var(--accent)' } : undefined}
                            >
                              {fps === 0 ? 'Off' : fps}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-medium text-[var(--text-primary)]">Disable Thermal Throttling</span>
                        <ToggleSwitch
                          label="Disable Thermal Throttling"
                          checked={draft.spoof.disableThermalThrottle}
                          onChange={(next) => updateSpoof('disableThermalThrottle', next)}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-medium text-[var(--text-primary)]">High Touch Sampling</span>
                        <ToggleSwitch
                          label="High Touch Sampling"
                          checked={draft.spoof.highTouchSampling}
                          onChange={(next) => updateSpoof('highTouchSampling', next)}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[13px] font-medium text-[var(--text-primary)]">Game Mode Boost</span>
                        <ToggleSwitch
                          label="Game Mode Boost"
                          checked={draft.spoof.gameModeBoost}
                          onChange={(next) => updateSpoof('gameModeBoost', next)}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 9. Privacy & Hide (FULL Video 2 SetLoc / Hide Apps & Paths features) */}
              {visibleMatches.privacy && (
                <div>
                  {renderAccordionHeader('privacy', 'Privacy & Hide')}
                  {(expanded.privacy || Boolean(filterLower)) && (
                    <div className="space-y-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/40 px-4 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-[13px] font-medium text-[var(--text-primary)]">Hide other apps from this app</div>
                          <div className="text-[11px] text-[var(--text-muted)]">Detected-app presets: {draft.spoof.detectedAppPresets} of 7 categories</div>
                        </div>
                        <ToggleSwitch
                          label="Hide other apps"
                          checked={draft.spoof.hideOtherApps}
                          onChange={(next) => updateSpoof('hideOtherApps', next)}
                        />
                      </div>

                      {draft.spoof.hideOtherApps && (
                        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-surface)] p-1">
                          <button
                            type="button"
                            onClick={() => updateSpoof('hideMode', 'whitelist')}
                            className={`h-8 rounded-lg text-[12px] font-semibold ${
                              draft.spoof.hideMode === 'whitelist'
                                ? 'text-white'
                                : 'text-[var(--text-secondary)]'
                            }`}
                            style={draft.spoof.hideMode === 'whitelist' ? { backgroundColor: 'var(--accent)' } : undefined}
                          >
                            Whitelist
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSpoof('hideMode', 'blacklist')}
                            className={`h-8 rounded-lg text-[12px] font-semibold ${
                              draft.spoof.hideMode === 'blacklist'
                                ? 'text-white'
                                : 'text-[var(--text-secondary)]'
                            }`}
                            style={draft.spoof.hideMode === 'blacklist' ? { backgroundColor: 'var(--accent)' } : undefined}
                          >
                            Blacklist
                          </button>
                        </div>
                      )}

                      {[
                        { key: 'systemAppsStayVisible' as const, label: 'System apps stay visible', desc: 'Built-in system apps are not hidden' },
                        { key: 'hideFolders' as const, label: 'Hide folders for this app', desc: 'Apply folder rules inside /sdcard' },
                        { key: 'hideDeveloperOptions' as const, label: 'Hide developer options', desc: 'USB debugging & mock location look off' },
                        { key: 'hideAccessibilityServices' as const, label: 'Hide accessibility services', desc: 'Accessibility looks off with no active services' },
                        { key: 'blockAccessibility' as const, label: 'Block accessibility for this app', desc: 'Its own accessibility service looks off' },
                        { key: 'hideKeyboard' as const, label: 'Hide keyboard (input method)', desc: `Only ${draft.spoof.shownKeyboard} shown as default` },
                        { key: 'hideDevicePolicy' as const, label: 'Hide device policy (DPM)', desc: 'Hides all device restrictions from this app' },
                        { key: 'invertLaunchProtection' as const, label: 'Invert launch protection', desc: 'Toggle global launch protection for this app' },
                      ].map((row) => (
                        <div key={row.key} className="flex items-center justify-between gap-3">
                          <div>
                            <div className="text-[13px] font-medium text-[var(--text-primary)]">{row.label}</div>
                            <div className="text-[11px] text-[var(--text-muted)]">{row.desc}</div>
                          </div>
                          <ToggleSwitch
                            label={row.label}
                            checked={Boolean(draft.spoof[row.key])}
                            onChange={(next) => updateSpoof(row.key, next)}
                          />
                        </div>
                      ))}
                      <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
                        <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                          Isolated Privacy Profile (HideMyAndroid)
                          <select
                            value={draft.spoof.isolatedProfileId}
                            onChange={(e) => updateSpoof('isolatedProfileId', e.target.value)}
                            aria-label="Isolated Privacy Profile"
                            className="mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-primary)]"
                          >
                            <option value="">None (Use default device profile)</option>
                            {isolatedProfiles.map((prof) => (
                              <option key={prof.id} value={prof.id}>
                                {prof.name}
                              </option>
                            ))}
                          </select>
                        </label>

                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-[13px] font-medium text-[var(--text-primary)]">Hide emulator traces</div>
                            <div className="text-[11px] text-[var(--text-muted)]">Mask QEMU/LDPlayer/BlueStacks markers</div>
                          </div>
                          <ToggleSwitch
                            label="Hide emulator traces"
                            checked={draft.spoof.hideEmulatorTraces}
                            onChange={(next) => updateSpoof('hideEmulatorTraces', next)}
                          />
                        </div>
                        {draft.spoof.hideEmulatorTraces && (
                          <select
                            value={draft.spoof.emulatorPreset}
                            onChange={(e) => updateSpoof('emulatorPreset', e.target.value)}
                            aria-label="Emulator preset"
                            className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px] text-[var(--text-primary)]"
                          >
                            {['LDPlayer', 'BlueStacks', 'NoxPlayer', 'MuMu', 'MEmu', 'Genymotion'].map((em) => (
                              <option key={em} value={em}>
                                {em}
                              </option>
                            ))}
                          </select>
                        )}

                        {[
                          { key: 'hideXposedFramework' as const, label: 'Hide Xposed / LSPosed framework', desc: 'Block stack traces, maps & class probes' },
                          { key: 'hideContacts' as const, label: 'Hide My Contacts', desc: 'Return empty cursor to ContactsProvider' },
                          { key: 'hideCallLogs' as const, label: 'Hide My Call Logs', desc: 'Return empty CallLog queries' },
                          { key: 'hideCalendar' as const, label: 'Hide My Calendar', desc: 'Hide personal events from this app' },
                          { key: 'hideSms' as const, label: 'Hide My SMS & MMS', desc: 'Isolate inbox & verification codes' },
                          { key: 'clipboardProtect' as const, label: 'Clipboard read protection', desc: 'Return blank clipboard on background reads' },
                        ].map((row) => (
                          <div key={row.key} className="flex items-center justify-between gap-3">
                            <div>
                              <div className="text-[13px] font-medium text-[var(--text-primary)]">{row.label}</div>
                              <div className="text-[11px] text-[var(--text-muted)]">{row.desc}</div>
                            </div>
                            <ToggleSwitch
                              label={row.label}
                              checked={Boolean(draft.spoof[row.key])}
                              onChange={(next) => updateSpoof(row.key, next)}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
