import React from 'react';
import {
  Power,
  Smartphone,
  Wifi,
  LockOpen,
  Layers,
  HardDrive,
  Mic,
  Volume2,
  Info,
  ShieldCheck,
  Fingerprint,
  ChevronRight,
  MapPin,
  Activity,
  Cpu,
  KeyRound,
  EyeOff,
  Network,
  Users,
  Satellite,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import type { DeepModulesState, GlobalHooksState } from '../../types/copg';
import type { IntegritySubTab } from '../sheets/IntegrityKeyboxSheet';
import { countActivePatches, formatShortId } from '../../utils/copgLogic';
import { SectionCard, ToggleSwitch } from '../ui/Primitives';

interface DeviceScreenProps {
  hooks: GlobalHooksState;
  deepModules: DeepModulesState;
  strings: Record<string, string>;
  onUpdateHooks: (patch: Partial<GlobalHooksState>, logMessage?: string) => void;
  onOpenImei: () => void;
  onOpenWifiMac: () => void;
  onOpenInstallPatches: () => void;
  onOpenAdvertisingId: () => void;
  onOpenAudioInfo: () => void;
  onOpenSetLoc: (tab?: 'map' | 'signals') => void;
  onOpenIntegrity: (tab?: IntegritySubTab) => void;
  onOpenDeepModule: (
    moduleKey: 'gyro' | 'emulator' | 'network' | 'hma'
  ) => void;
  fakeLocationCount: number;
}

export function DeviceScreen({
  hooks,
  deepModules,
  strings,
  onUpdateHooks,
  onOpenImei,
  onOpenWifiMac,
  onOpenInstallPatches,
  onOpenAdvertisingId,
  onOpenAudioInfo,
  onOpenSetLoc,
  onOpenIntegrity,
  onOpenDeepModule,
  fakeLocationCount,
}: DeviceScreenProps) {
  const activePatches = countActivePatches(hooks.installPatches);
  const emuVectorsOn = Object.values(deepModules.emulatorStealth.vectors).filter(Boolean).length;
  const gyroSensorsOn = Object.values(deepModules.gyroSensor.emulatedSensors).filter(Boolean).length;
  const activePortRules = deepModules.vpnHide.portRules.filter((r) => r.enabled).length;
  const activeProxyRules = deepModules.proxyEngine.rules.filter((r) => r.enabled).length;
  const targetAppsCount = Object.entries(deepModules.specter.targetAppEnabled).filter(
    ([pkg, on]) => on && deepModules.specter.targetAppModes[pkg] !== 'skip'
  ).length;
  const activeKeybox =
    deepModules.specter.keyboxRecords.find((k) => k.id === deepModules.specter.activeKeyboxId) ??
    deepModules.specter.keyboxRecords[0];
  const envFlagsOn = [
    deepModules.portalEnv.gnssSpoofEnabled,
    deepModules.portalEnv.cellSpoofEnabled,
    deepModules.portalEnv.wifiSpoofEnabled ?? true,
    deepModules.portalEnv.bluetoothSpoofEnabled ?? false,
  ].filter(Boolean).length;

  return (
    <div className="space-y-5">
      <div className="px-0.5">
        <h1 className="text-[28px] font-extrabold tracking-tight text-[var(--text-primary)]">
          {strings.device}
        </h1>
        <p className="mt-0.5 text-[12.5px] text-[var(--text-secondary)]">
          Global system-server &amp; kernel hooks — per-app overrides live in Library → Packages.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: System-Server & Global Hooks */}
        <div className="space-y-5 lg:col-span-6">
          <SectionCard title={strings.systemServer}>
            <div className="flex min-h-[64px] items-center justify-between gap-2.5 px-4 py-3 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]">
                  <Power className="h-[18px] w-[18px]" />
                </span>
                <span className="whitespace-nowrap text-[14.5px] font-semibold text-[var(--text-primary)]">
                  System-Server Spoofs
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 text-[12.5px] font-semibold ${
                    hooks.systemServerSpoofs
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      hooks.systemServerSpoofs ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  {hooks.systemServerSpoofs ? strings.active : strings.inactive}
                </span>
                <ToggleSwitch
                  label="System-Server Spoofs"
                  checked={hooks.systemServerSpoofs}
                  onChange={(next) =>
                    onUpdateHooks({ systemServerSpoofs: next }, `System-Server Spoofs ${next ? 'enabled' : 'disabled'}`)
                  }
                />
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Global Hooks & Hardware · Kernel / System">
            <div className="divide-y divide-[var(--border-subtle)]">
              <button
                type="button"
                onClick={onOpenImei}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
              >
                <div className="flex items-center gap-3">
                  <Smartphone className="h-[18px] w-[18px] shrink-0 text-[var(--text-secondary)]" />
                  <span className="text-[14.5px] font-medium text-[var(--text-primary)]">Global IMEI</span>
                </div>
                <div className="flex items-center gap-1.5 text-[13.5px] text-[var(--text-secondary)]">
                  <span className={hooks.globalImeiEnabled ? 'font-mono-tech text-[12.5px]' : ''}>
                    {hooks.globalImeiEnabled ? formatShortId(hooks.globalImei1, 8) : 'Off'}
                  </span>
                  <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                </div>
              </button>

              <button
                type="button"
                onClick={onOpenWifiMac}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
              >
                <div className="flex items-center gap-3">
                  <Wifi className="h-[18px] w-[18px] shrink-0 text-[var(--text-secondary)]" />
                  <span className="text-[14.5px] font-medium text-[var(--text-primary)]">WiFi MAC Control</span>
                </div>
                <div className="flex items-center gap-1.5 text-[13.5px] text-[var(--text-secondary)]">
                  <span className={hooks.wifiMacEnabled ? 'font-mono-tech text-[12.5px]' : ''}>
                    {hooks.wifiMacEnabled ? hooks.wifiMacAddress : 'Off'}
                  </span>
                  <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                </div>
              </button>

              <div className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                <div className="flex items-center gap-3">
                  <LockOpen className="h-[18px] w-[18px] shrink-0 text-[var(--text-secondary)]" />
                  <span className="text-[14.5px] font-medium text-[var(--text-primary)]">Disable FLAG_SECURE</span>
                </div>
                <ToggleSwitch
                  label="Disable FLAG_SECURE"
                  checked={hooks.disableFlagSecure}
                  onChange={(next) =>
                    onUpdateHooks({ disableFlagSecure: next }, `Disable FLAG_SECURE -> ${next}`)
                  }
                />
              </div>

              <div className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                <div className="flex items-center gap-3">
                  <Layers className="h-[18px] w-[18px] shrink-0 text-[var(--text-secondary)]" />
                  <span className="text-[14.5px] font-medium text-[var(--text-primary)]">Keep Overlay Windows</span>
                </div>
                <ToggleSwitch
                  label="Keep Overlay Windows"
                  checked={hooks.keepOverlayWindows}
                  onChange={(next) =>
                    onUpdateHooks({ keepOverlayWindows: next }, `Keep Overlay Windows -> ${next}`)
                  }
                />
              </div>

              <div className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                <div className="flex items-center gap-3">
                  <HardDrive className="h-[18px] w-[18px] shrink-0 text-[var(--text-secondary)]" />
                  <span className="text-[14.5px] font-medium text-[var(--text-primary)]">No Storage Restrict</span>
                </div>
                <ToggleSwitch
                  label="No Storage Restrict"
                  checked={hooks.noStorageRestrict}
                  onChange={(next) =>
                    onUpdateHooks({ noStorageRestrict: next }, `No Storage Restrict -> ${next}`)
                  }
                />
              </div>

              <div className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                <div className="flex items-center gap-3">
                  <Mic className="h-[18px] w-[18px] shrink-0 text-[var(--text-secondary)]" />
                  <span className="text-[14.5px] font-medium text-[var(--text-primary)]">Concurrent Mic</span>
                </div>
                <ToggleSwitch
                  label="Concurrent Mic"
                  checked={hooks.concurrentMic}
                  onChange={(next) =>
                    onUpdateHooks({ concurrentMic: next }, `Concurrent Mic -> ${next}`)
                  }
                />
              </div>

              <div className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                <div className="flex items-center gap-2.5">
                  <Volume2 className="h-[18px] w-[18px] shrink-0 text-[var(--text-secondary)]" />
                  <span className="text-[14.5px] font-medium text-[var(--text-primary)]">Record Internal Audio</span>
                  <button
                    type="button"
                    onClick={onOpenAudioInfo}
                    aria-label="About Record Internal Audio"
                    className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
                  >
                    <Info className="h-3.5 w-3.5" />
                  </button>
                </div>
                <ToggleSwitch
                  label="Record Internal Audio"
                  checked={hooks.recordInternalAudio}
                  onChange={(next) =>
                    onUpdateHooks({ recordInternalAudio: next }, `Record Internal Audio -> ${next}`)
                  }
                />
              </div>

              <button
                type="button"
                onClick={onOpenInstallPatches}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
              >
                <div className="flex items-center gap-3">
                  <ShieldCheck className="h-[18px] w-[18px] shrink-0 text-[var(--text-secondary)]" />
                  <span className="text-[14.5px] font-medium text-[var(--text-primary)]">Install Patches</span>
                </div>
                <div className="flex items-center gap-1.5 text-[13.5px] text-[var(--text-secondary)]">
                  <span className="tabular-nums">{activePatches} on</span>
                  <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenDeepModule('gyro')}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
              >
                <div className="flex items-center gap-3">
                  <Activity className="h-[18px] w-[18px] shrink-0 text-[var(--text-secondary)]" />
                  <span className="text-[14.5px] font-medium text-[var(--text-primary)]">Gyro &amp; Virtual Sensors</span>
                </div>
                <div className="flex items-center gap-1.5 text-[13.5px] text-[var(--text-secondary)]">
                  <span>{deepModules.gyroSensor.enabled ? `${gyroSensorsOn}/5 fused` : 'Off'}</span>
                  <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenDeepModule('emulator')}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
              >
                <div className="flex items-center gap-3">
                  <Cpu className="h-[18px] w-[18px] shrink-0 text-[var(--text-secondary)]" />
                  <span className="text-[14.5px] font-medium text-[var(--text-primary)]">Emulator Stealth ({deepModules.emulatorStealth.preset})</span>
                </div>
                <div className="flex items-center gap-1.5 text-[13.5px] text-[var(--text-secondary)]">
                  <span>{deepModules.emulatorStealth.enabled ? `${emuVectorsOn}/12 vectors` : 'Off'}</span>
                  <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                </div>
              </button>
            </div>
          </SectionCard>
        </div>

        {/* Right Column: Card 3 — Location, Network & Integrity (System / Kernel Engines) */}
        <div className="space-y-5 lg:col-span-6">
          <SectionCard title="Location, Network & Kernel Integrity">
            <div className="divide-y divide-[var(--border-subtle)]">
              <GroupRow
                icon={<MapPin className="h-[18px] w-[18px]" />}
                accentClass="bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                title="SetLoc Map & Portal Signals"
                subtitle={`${fakeLocationCount} apps · ${deepModules.portalEnv.satelliteCount} sats · ${envFlagsOn}/4 env · MCC ${deepModules.portalEnv.mcc}`}
                status={deepModules.portalEnv.enabled ? 'On' : 'Ready'}
                active={deepModules.portalEnv.enabled}
                onClick={() => onOpenSetLoc('map')}
              />
              <GroupRow
                icon={<Network className="h-[18px] w-[18px]" />}
                accentClass="bg-violet-500/12 text-violet-600 dark:text-violet-400"
                title="Network Stealth & Proxy Engine"
                subtitle={`VPN Hide (${deepModules.vpnHide.nativeBackend} · ${activePortRules} ports) · ${deepModules.proxyEngine.core} (${activeProxyRules} rules)`}
                status={deepModules.vpnHide.enabled || deepModules.proxyEngine.enabled ? 'Active' : 'Off'}
                active={deepModules.vpnHide.enabled || deepModules.proxyEngine.enabled}
                onClick={() => onOpenDeepModule('network')}
              />
              <GroupRow
                icon={<Users className="h-[18px] w-[18px]" />}
                accentClass="bg-rose-500/12 text-rose-600 dark:text-rose-400"
                title="HMA & Guise Isolation Profiles"
                subtitle={`${deepModules.hmaPrivacy.profiles.length} system isolation templates · Contacts / SMS / LAN`}
                status={deepModules.hmaPrivacy.enabled ? 'Active' : 'Off'}
                active={deepModules.hmaPrivacy.enabled}
                onClick={() => onOpenDeepModule('hma')}
              />
              <GroupRow
                icon={<KeyRound className="h-[18px] w-[18px]" />}
                accentClass="bg-teal-500/12 text-teal-600 dark:text-teal-400"
                title="Integrity, Keybox & PIF"
                subtitle={`${activeKeybox?.name ?? 'No keybox'} · ${deepModules.specter.pif.model} · Patch ${deepModules.specter.liveSecurityPatch} · ${targetAppsCount} targets`}
                status={
                  deepModules.specter.enabled
                    ? deepModules.specter.keyboxStatus === 'valid'
                      ? 'Valid'
                      : 'Check'
                    : 'Off'
                }
                active={deepModules.specter.enabled}
                onClick={() => onOpenIntegrity('hub')}
              />
            </div>
          </SectionCard>

          {!hooks.systemServerSpoofs && (
            <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 p-3.5 text-[13px] font-medium text-rose-700 dark:text-rose-300">
              Turn on &quot;System-Server Spoofs&quot; above before Install Patches and Binder hooks take effect.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function GroupRow({
  icon,
  accentClass,
  title,
  subtitle,
  status,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  accentClass: string;
  title: string;
  subtitle: string;
  status: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${accentClass}`}>
          {icon}
        </span>
        <div className="min-w-0">
          <div className="truncate text-[14px] font-semibold text-[var(--text-primary)]">
            {title}
          </div>
          <div className="truncate text-[11.5px] text-[var(--text-secondary)]">
            {subtitle}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5 text-[12px] font-semibold">
        <span className={active ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-muted)]'}>
          {status}
        </span>
        <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
      </div>
    </button>
  );
}
