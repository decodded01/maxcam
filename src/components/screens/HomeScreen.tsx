import React from 'react';
import {
  Bluetooth,
  Smartphone,
  Cpu,
  Zap,
  Shield,
  Monitor,
  Settings2,
  ChevronRight,
  Layers,
  MapPin,
  Box,
  Plus,
  Radio,
  Sparkles,
  Trash2,
  Wifi,
} from 'lucide-react';
import { SYSTEM_INFO } from '../../data/presets';
import type {
  GlobalHooksState,
  LibraryTab,
  PortalEnvConfig,
  SpoofProfile,
  SystemInfo,
  TabId,
} from '../../types/copg';
import { SectionCard, ToggleSwitch } from '../ui/Primitives';

interface HomeScreenProps {
  devicesCount: number;
  packagesCount: number;
  hiddenAppsCount: number;
  activePatchesCount: number;
  globalHooks: GlobalHooksState;
  portalEnv: PortalEnvConfig;
  spoofProfiles: SpoofProfile[];
  activeProfile: SpoofProfile | null;
  gpsSpoofingActive: boolean;
  showWhatsNewBanner: boolean;
  strings: Record<string, string>;
  onNavigateTab: (tab: TabId, libraryTab?: LibraryTab) => void;
  onOpenWhatsNew: () => void;
  onDismissWhatsNew: () => void;
  onOpenSetLoc: () => void;
  onOpenPatches: () => void;
  onCreateProfile: () => void;
  onEditProfile: (profile: SpoofProfile) => void;
  onToggleProfile: (profileId: string, next: boolean) => void;
  onDeleteProfile: (profileId: string) => void;
  onToggleEnv: (kind: 'cells' | 'wifi' | 'bluetooth') => void;
  onToggleGpsSpoofing: (next: boolean) => void;
}

export function HomeScreen({
  devicesCount,
  packagesCount,
  hiddenAppsCount,
  activePatchesCount,
  globalHooks,
  portalEnv,
  spoofProfiles,
  activeProfile,
  gpsSpoofingActive,
  showWhatsNewBanner,
  strings,
  onNavigateTab,
  onOpenWhatsNew,
  onDismissWhatsNew,
  onOpenSetLoc,
  onOpenPatches,
  onCreateProfile,
  onEditProfile,
  onToggleProfile,
  onDeleteProfile,
  onToggleEnv,
  onToggleGpsSpoofing,
}: HomeScreenProps) {
  const sysRows: { icon: React.ReactNode; label: string; value: string; mono?: boolean }[] = [
    { icon: <Smartphone className="h-[18px] w-[18px]" />, label: 'Android Version', value: SYSTEM_INFO.androidVersion },
    { icon: <Cpu className="h-[18px] w-[18px]" />, label: 'ABI', value: SYSTEM_INFO.abi, mono: true },
    { icon: <Zap className="h-[18px] w-[18px]" />, label: 'Zygisk Variant', value: SYSTEM_INFO.zygiskVariant },
    { icon: <Shield className="h-[18px] w-[18px]" />, label: 'Root Version', value: SYSTEM_INFO.rootVersion },
    { icon: <Monitor className="h-[18px] w-[18px]" />, label: 'GPU', value: SYSTEM_INFO.gpu },
    { icon: <Settings2 className="h-[18px] w-[18px]" />, label: 'Kernel Version', value: SYSTEM_INFO.kernelVersion, mono: true },
  ];

  const info: SystemInfo = SYSTEM_INFO;
  const cellsOn = portalEnv.cellSpoofEnabled;
  const wifiOn = portalEnv.wifiSpoofEnabled ?? true;
  const btOn = portalEnv.bluetoothSpoofEnabled ?? false;

  return (
    <div className="space-y-5">
      {/* Top Hero Area: Exact Current profile readout when a spoof profile is ON, otherwise normal MaxCam card */}
      {activeProfile ? (
        <div className="space-y-3">
          <div className="px-0.5 text-[12px] font-medium text-[var(--text-secondary)]">
            {devicesCount} models · {packagesCount} apps · Free Open
          </div>
          <div className="copg-card rounded-[26px] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-bold tracking-tight text-[var(--text-secondary)]">
              Current profile
            </span>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-emerald-600 dark:text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                On
              </span>
              <ToggleSwitch
                label={`Disable ${activeProfile.name}`}
                checked={true}
                onChange={(next) => onToggleProfile(activeProfile.id, next)}
              />
            </div>
          </div>

          {/* Profile Title Row */}
          <button
            type="button"
            onClick={() => onEditProfile(activeProfile)}
            className="mt-3.5 flex w-full items-center gap-3.5 text-left"
          >
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Smartphone className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-[21px] font-extrabold leading-tight tracking-tight text-[var(--text-primary)] sm:text-[24px]">
                {activeProfile.name}
              </h1>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12.5px] text-[var(--text-secondary)]">
                <span className="truncate">{activeProfile.deviceName}</span>
                {(activeProfile.gpsPointSet || gpsSpoofingActive) && (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                    • GPS point set
                  </span>
                )}
              </div>
            </div>
          </button>

          {/* Exact 2-Column Readout Box matching Verifus SPF screenshot */}
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">Android</div>
              <div className="mt-0.5 truncate text-[13px] font-bold text-[var(--text-primary)]">
                {activeProfile.androidVersion} · API {activeProfile.sdk}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">Applied apps</div>
              <div className="mt-0.5 truncate text-[13px] font-bold text-[var(--text-primary)]">
                {activeProfile.appliedPackageIds.length} {activeProfile.appliedPackageIds.length === 1 ? 'app' : 'apps'}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">Country</div>
              <div className="mt-0.5 truncate text-[13px] font-bold text-[var(--text-primary)]">
                {activeProfile.countryFlag} {activeProfile.countryName} ({activeProfile.countryCode})
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">Profile carrier</div>
              <div className="mt-0.5 truncate text-[13px] font-bold text-[var(--text-primary)]">
                {activeProfile.carrierName}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">Time zone</div>
              <div className="mt-0.5 truncate text-[13px] font-bold text-[var(--text-primary)]">
                {activeProfile.timeZone}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">Security patch</div>
              <div className="font-mono-tech mt-0.5 truncate text-[12.5px] font-bold text-[var(--text-primary)]">
                {activeProfile.securityPatch}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">Processor</div>
              <div className="mt-0.5 truncate text-[13px] font-bold text-[var(--text-primary)]">
                {activeProfile.processor}
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">Display</div>
              <div className="font-mono-tech mt-0.5 text-[11px] font-bold leading-snug text-[var(--text-primary)]">
                {activeProfile.displayResolution} · {activeProfile.displayPpi} ppi · {activeProfile.displayRefreshHz} Hz
              </div>
            </div>
          </div>

          {/* GPS Spoofing Row */}
          <div className="mt-3 flex items-center justify-between gap-3 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-3">
            <button
              type="button"
              onClick={onOpenSetLoc}
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                <MapPin className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-[var(--text-primary)]">GPS spoofing</div>
                <div className="truncate text-[11px] text-[var(--text-secondary)]">
                  {activeProfile.identity
                    ? `${activeProfile.identity.latitude.toFixed(4)}, ${activeProfile.identity.longitude.toFixed(4)} · Tap for SetLoc`
                    : 'Tap to open SetLoc Google Map'}
                </div>
              </div>
            </button>
            <div className="flex shrink-0 items-center gap-2">
              <span
                className={`text-[11.5px] font-bold ${
                  gpsSpoofingActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-muted)]'
                }`}
              >
                {gpsSpoofingActive ? 'On' : 'Off'}
              </span>
              <ToggleSwitch
                label="GPS spoofing"
                checked={gpsSpoofingActive}
                onChange={onToggleGpsSpoofing}
              />
            </div>
          </div>

          {/* Environment Spoofing Row: 3 Stacked Tiles matching Verifus SPF */}
          <div className="mt-3">
            <div className="mb-2 px-0.5 text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
              Environment spoofing
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onToggleEnv('cells')}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-center transition-all ${
                  cellsOn
                    ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                <Radio className="h-4 w-4 shrink-0" />
                <span className="text-[12px] font-bold leading-tight">Cells</span>
                <span className={`text-[10.5px] font-semibold ${cellsOn ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-muted)]'}`}>
                  {cellsOn ? 'On' : 'Off'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onToggleEnv('wifi')}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-center transition-all ${
                  wifiOn
                    ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                <Wifi className="h-4 w-4 shrink-0" />
                <span className="text-[12px] font-bold leading-tight">Wi-Fi</span>
                <span className={`text-[10.5px] font-semibold ${wifiOn ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-muted)]'}`}>
                  {wifiOn ? 'On' : 'Off'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onToggleEnv('bluetooth')}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-center transition-all ${
                  btOn
                    ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                <Bluetooth className="h-4 w-4 shrink-0" />
                <span className="text-[12px] font-bold leading-tight">Bluetooth</span>
                <span className={`text-[10.5px] font-semibold ${btOn ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-muted)]'}`}>
                  {btOn ? 'On' : 'Off'}
                </span>
              </button>
            </div>
          </div>
          </div>
        </div>
      ) : (
        /* Normal MaxCam Hero Card when no profile is spoofed */
        <div className="copg-card rounded-[24px] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <p className="text-[13px] font-medium text-[var(--text-secondary)]">
              Zygisk &amp; Virtual Camera Suite
            </p>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold tracking-wide text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-300">
              FREE · OPEN
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
            <h1 className="text-[32px] font-extrabold leading-none tracking-tight text-[var(--text-primary)] sm:text-[36px]">
              MaxCam
            </h1>
            <span className="font-mono-tech rounded-md bg-[var(--bg-surface-subtle)] px-2 py-0.5 text-[12px] font-medium text-[var(--text-secondary)]">
              {info.moduleVersion}
            </span>
          </div>

          <p className="mt-2 text-[14px] text-[var(--text-secondary)]">
            Advanced Android Customization, Virtual Camera &amp; Spoofing
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px]">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold"
              style={{
                backgroundColor: globalHooks.systemServerSpoofs ? 'var(--accent-soft)' : 'var(--bg-surface-subtle)',
                color: globalHooks.systemServerSpoofs ? 'var(--accent-text)' : 'var(--text-secondary)',
              }}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  globalHooks.systemServerSpoofs ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
                aria-hidden="true"
              />
              {globalHooks.systemServerSpoofs ? strings.active : strings.inactive}
            </span>
            <span className="rounded-full bg-[var(--bg-surface-subtle)] px-3 py-1 font-medium text-[var(--text-secondary)]">
              {info.rootManager}
            </span>
            <span className="text-[var(--text-muted)]">·</span>
            <span className="font-mono-tech text-[12px] text-[var(--text-secondary)]">
              {activePatchesCount}/7 patches
            </span>
          </div>
        </div>
      )}

      {/* Create profile CTA + Profiles list */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={onCreateProfile}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[13.5px] font-bold text-white shadow-sm transition-transform active:scale-[0.99]"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>Create profile</span>
        </button>

        {spoofProfiles.length > 0 && (
          <SectionCard title="Profiles · tap to edit">
            <div className="divide-y divide-[var(--border-subtle)]">
              {spoofProfiles.map((prof) => {
                const isActive = activeProfile?.id === prof.id;
                return (
                  <div
                    key={prof.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
                  >
                    <button
                      type="button"
                      onClick={() => onEditProfile(prof)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[18px] ${
                          isActive
                            ? 'bg-emerald-500/15'
                            : 'bg-[var(--bg-surface-subtle)]'
                        }`}
                      >
                        {prof.countryFlag}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[13.5px] font-bold text-[var(--text-primary)]">
                            {prof.name}
                          </span>
                          {isActive && (
                            <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-700 uppercase dark:text-emerald-300">
                              Active
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[11.5px] text-[var(--text-secondary)]">
                          Android {prof.androidVersion} · {prof.carrierName} ·{' '}
                          {prof.appliedPackageIds.length} {prof.appliedPackageIds.length === 1 ? 'app' : 'apps'}
                        </div>
                      </div>
                    </button>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onDeleteProfile(prof.id)}
                        aria-label={`Delete ${prof.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <ToggleSwitch
                        label={`Activate ${prof.name}`}
                        checked={isActive}
                        onChange={(next) => onToggleProfile(prof.id, next)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </SectionCard>
        )}
      </div>

      {/* COPG Next "New content available" banner */}
      {showWhatsNewBanner && (
        <div
          className="rounded-[22px] border border-[var(--border-subtle)] p-5"
          style={{ backgroundColor: 'var(--accent-soft)' }}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" style={{ color: 'var(--accent-text)' }} />
                <h2 className="text-[15px] font-bold text-[var(--text-primary)]">
                  New content available
                </h2>
              </div>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                4 devices · 3 photos · 1 CPU
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onDismissWhatsNew}
                className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-[13px] font-semibold text-[var(--text-primary)] transition-opacity hover:opacity-85 whitespace-nowrap shrink-0"
              >
                Not now
              </button>
              <button
                type="button"
                onClick={onOpenWhatsNew}
                className="rounded-xl px-4 py-2 text-[13px] font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                See what&apos;s new
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Stats + System Overview */}
      <div className="space-y-5">
        <div>
          <h2 className="mb-2.5 px-1 text-[13px] font-semibold text-[var(--text-secondary)]">
            {strings.quickStats}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => onNavigateTab('library', 'devices')}
              className="copg-card group flex flex-col items-start rounded-[22px] p-5 text-left transition-transform duration-150 active:scale-[0.99]"
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                  {strings.devices}
                </span>
                <Smartphone className="h-4 w-4 text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent-text)]" />
              </div>
              <span className="tabular-nums mt-2 text-[30px] font-bold leading-none text-[var(--text-primary)]">
                {devicesCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('library', 'packages')}
              className="copg-card group flex flex-col items-start rounded-[22px] p-5 text-left transition-transform duration-150 active:scale-[0.99]"
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                  {strings.packages}
                </span>
                <Box className="h-4 w-4 text-[var(--text-muted)] transition-colors group-hover:text-[var(--accent-text)]" />
              </div>
              <span className="tabular-nums mt-2 text-[30px] font-bold leading-none text-[var(--text-primary)]">
                {packagesCount}
              </span>
            </button>
          </div>
        </div>

        <SectionCard title={strings.system}>
          <div className="divide-y divide-[var(--border-subtle)]">
            {sysRows.map((row) => (
              <div
                key={row.label}
                className="flex min-h-[54px] items-center justify-between gap-4 px-4 py-3 sm:px-5"
              >
                <div className="flex shrink-0 items-center gap-3 text-[var(--text-secondary)]">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-surface-subtle)] text-[var(--accent-text)]">
                    {row.icon}
                  </span>
                  <span className="text-[14px] font-medium text-[var(--text-primary)]">
                    {row.label}
                  </span>
                </div>
                <span
                  className={`max-w-[58%] break-words text-right text-[13px] leading-snug text-[var(--text-secondary)] sm:max-w-none sm:text-[14px] ${
                    row.mono ? 'font-mono-tech text-[11.5px] sm:text-[13px]' : ''
                  }`}
                  title={row.value}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
