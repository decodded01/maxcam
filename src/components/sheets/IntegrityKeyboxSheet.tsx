import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCheck,
  CheckCircle2,
  Code2,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileKey2,
  FolderSearch,
  KeyRound,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import type {
  GlobalHooksState,
  KeyboxRecord,
  PackageEntry,
  PifConfig,
  PifLogEntry,
  SpecterConfig,
  TargetAppMode,
} from '../../types/copg';
import {
  checkKeyboxRevocation,
  deleteKeyboxRecord,
  fetchPifProfile,
  generateLocalRkpKeybox,
  syncSecurityBulletinPatch,
  uploadKeyboxXml,
} from '../../utils/api';
import {
  buildCustomMyKeymintToml,
  buildPifJson,
  parseAndValidateKeyboxXml,
  runIntegrityConflictScan,
  type ConflictFinding,
} from '../../utils/keyboxLogic';
import { downloadTextFile } from '../../utils/storage';
import { BottomSheet, ToggleSwitch } from '../ui/Primitives';

export type IntegritySubTab = 'hub' | 'pif' | 'keybox' | 'targets';

interface IntegrityKeyboxSheetProps {
  open: boolean;
  initialTab?: IntegritySubTab;
  onClose: () => void;
  config: SpecterConfig;
  globalHooks: GlobalHooksState;
  vpnHideEnabled: boolean;
  packages: PackageEntry[];
  onChange: (patch: Partial<SpecterConfig>, msg?: string) => void;
  onEnableSystemServer: () => void;
  onToast: (msg: string) => void;
}

function nowTimeHms(): string {
  return new Date().toTimeString().slice(0, 8);
}

function makeLog(level: PifLogEntry['level'], text: string): PifLogEntry {
  return {
    id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    time: nowTimeHms(),
    level,
    text,
  };
}

export function IntegrityKeyboxSheet({
  open,
  initialTab = 'hub',
  onClose,
  config,
  globalHooks,
  vpnHideEnabled,
  packages,
  onChange,
  onEnableSystemServer,
  onToast,
}: IntegrityKeyboxSheetProps) {
  const [subTab, setSubTab] = useState<IntegritySubTab>(initialTab);
  const [showPifJson, setShowPifJson] = useState(false);
  const [fetchingPif, setFetchingPif] = useState(false);
  const [uploadingXml, setUploadingXml] = useState(false);
  const [generatingRkp, setGeneratingRkp] = useState(false);
  const [syncingPatch, setSyncingPatch] = useState(false);
  const [checkingKbId, setCheckingKbId] = useState<string | null>(null);
  const [showConflicts, setShowConflicts] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [systemAppsOnly, setSystemAppsOnly] = useState(false);
  const [showAllApps, setShowAllApps] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync subTab whenever sheet opens to a specific tab
  React.useEffect(() => {
    if (open) {
      setSubTab(initialTab);
    }
  }, [open, initialTab]);

  const activeKeybox =
    config.keyboxRecords.find((k) => k.id === config.activeKeyboxId) ??
    config.keyboxRecords[0];

  const configuredTargetEntries = useMemo(() => {
    const keys = new Set([
      ...Object.keys(config.targetAppModes),
      ...Object.keys(config.targetAppEnabled),
    ]);
    return Array.from(keys).map((packageName) => ({
      packageName,
      mode: (config.targetAppModes[packageName] ?? 'auto') as TargetAppMode,
      enabled: config.targetAppEnabled[packageName] ?? false,
    }));
  }, [config.targetAppModes, config.targetAppEnabled]);

  const configuredCount = useMemo(
    () => configuredTargetEntries.filter((e) => e.enabled && e.mode !== 'skip').length,
    [configuredTargetEntries]
  );

  const conflictFindings = useMemo(
    () =>
      runIntegrityConflictScan({
        specter: config,
        globalHooks,
        vpnHideEnabled,
        configuredTargetCount: configuredCount,
      }),
    [config, globalHooks, vpnHideEnabled, configuredCount]
  );

  const warnConflictCount = conflictFindings.filter((f) => f.severity === 'warn').length;

  const updatePif = (patch: Partial<PifConfig>, msg?: string) => {
    onChange({ pif: { ...config.pif, ...patch } }, msg);
  };

  const appendPifLogs = (entries: PifLogEntry[], extra?: Partial<PifConfig>) => {
    onChange({
      pif: {
        ...config.pif,
        ...(extra ?? {}),
        logs: [...config.pif.logs.slice(-60), ...entries],
      },
    });
  };

  const handleFetchPif = async () => {
    setFetchingPif(true);
    try {
      const res = await fetchPifProfile();
      if (res.ok && res.profile) {
        const lines = (res.logs ?? []).map((t, idx) =>
          makeLog(idx === (res.logs?.length ?? 1) - 1 ? 'ok' : 'info', t)
        );
        appendPifLogs(lines, {
          ...res.profile,
          lastFetchedAt: `${new Date().toISOString().slice(0, 10)} ${res.fetchedAt ?? nowTimeHms()}`,
        });
        onToast(`Fetched ${res.profile.model} (${res.profile.product})`);
      } else {
        appendPifLogs([makeLog('err', res.error ?? 'Failed to fetch PIF fingerprint')]);
        onToast(res.error ?? 'Fetch failed');
      }
    } finally {
      setFetchingPif(false);
    }
  };

  const handleKeyboxFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingXml(true);
    try {
      const xml = await file.text();
      const localCheck = parseAndValidateKeyboxXml(xml);
      if (!localCheck.ok) {
        onToast(localCheck.error ?? 'Invalid keybox XML');
        return;
      }

      const uploaded = await uploadKeyboxXml({ name: file.name, xml });
      const record: KeyboxRecord = uploaded.ok
        ? uploaded.record
        : {
            id: `kb_local_${Date.now()}`,
            name: file.name,
            deviceId: localCheck.deviceId,
            hasRsa: localCheck.hasRsa,
            hasEc: localCheck.hasEc,
            rsaCertCount: localCheck.rsaCertCount,
            ecCertCount: localCheck.ecCertCount,
            sha256Preview: 'local',
            status: localCheck.status,
            source: 'upload',
            uploadedAt: new Date().toISOString(),
          };

      onChange(
        {
          keyboxSource: 'custom_xml',
          keyboxStatus: record.status === 'revoked' ? 'revoked' : 'valid',
          activeKeyboxId: record.id,
          keyboxRecords: [record, ...config.keyboxRecords],
        },
        `Imported keybox ${record.name} (RSA:${record.hasRsa ? record.rsaCertCount : 0} EC:${record.hasEc ? record.ecCertCount : 0})`
      );
      setSubTab('keybox');
      onToast(
        uploaded.ok
          ? `Validated & installed ${record.name}`
          : `Validated locally: ${record.name}`
      );
    } finally {
      setUploadingXml(false);
    }
  };

  const handleGenerateRkp = async () => {
    setGeneratingRkp(true);
    try {
      const res = await generateLocalRkpKeybox();
      if (res.ok && res.record) {
        onChange(
          {
            activeKeyboxId: res.record.id,
            keyboxStatus: 'valid',
            rkpLocalSigningEnabled: true,
            keyboxRecords: [res.record, ...config.keyboxRecords],
          },
          `Generated local RKP keybox profile ${res.record.deviceId}`
        );
        onToast(`Created local RKP profile ${res.record.deviceId}`);
      } else {
        onToast(res.error ?? 'Could not generate RKP profile');
      }
    } finally {
      setGeneratingRkp(false);
    }
  };

  const handleCheckRevocation = async (kb: KeyboxRecord) => {
    setCheckingKbId(kb.id);
    try {
      const res = await checkKeyboxRevocation(kb.id);
      const nextStatus = res.status ?? kb.status;
      onChange(
        {
          keyboxStatus: nextStatus === 'revoked' ? 'revoked' : 'valid',
          lastRevocationCheck: res.checkedAt ?? nowTimeHms(),
          keyboxRecords: config.keyboxRecords.map((item) =>
            item.id === kb.id ? { ...item, status: nextStatus } : item
          ),
        },
        `Revocation check for ${kb.name} -> ${nextStatus.toUpperCase()}`
      );
      onToast(res.detail ?? `${kb.name}: ${nextStatus}`);
    } finally {
      setCheckingKbId(null);
    }
  };

  const handleDeleteKeybox = async (kb: KeyboxRecord) => {
    if (!kb.id.startsWith('kb-aosp') && !kb.id.startsWith('kb-catalog') && !kb.id.startsWith('kb_local')) {
      await deleteKeyboxRecord(kb.id);
    }
    const nextList = config.keyboxRecords.filter((item) => item.id !== kb.id);
    onChange(
      {
        keyboxRecords: nextList,
        activeKeyboxId:
          config.activeKeyboxId === kb.id ? nextList[0]?.id ?? '' : config.activeKeyboxId,
      },
      `Removed keybox ${kb.name}`
    );
    onToast(`Removed ${kb.name}`);
  };

  const handleSyncSecurityPatch = async () => {
    setSyncingPatch(true);
    try {
      const res = await syncSecurityBulletinPatch();
      const patchLevel = res.securityPatch ?? new Date().toISOString().slice(0, 7) + '-05';
      const syncedAt = res.syncedAt ?? patchLevel;
      onChange(
        {
          liveSecurityPatch: patchLevel,
          securityBulletinSyncedAt: syncedAt,
          pif: { ...config.pif, securityPatch: patchLevel },
        },
        `Synced Android Security Bulletin patch level -> ${patchLevel}`
      );
      onToast(`Patch level synced: ${patchLevel}`);
    } finally {
      setSyncingPatch(false);
    }
  };

  const handleExportToml = (which: 'injector' | 'config' | 'pif') => {
    if (which === 'pif') {
      downloadTextFile('pif.json', buildPifJson(config.pif));
      onToast('Downloaded pif.json');
      return;
    }
    const { injectorToml, configToml } = buildCustomMyKeymintToml({
      specter: config,
      targets: configuredTargetEntries,
      activeKeyboxName: activeKeybox?.name ?? 'keybox.xml',
    });
    if (which === 'injector') {
      downloadTextFile('injector.toml', injectorToml, 'text/plain');
      onToast('Downloaded injector.toml');
    } else {
      downloadTextFile('config.toml', configToml, 'text/plain');
      onToast('Downloaded config.toml');
    }
  };

  const handleFixConflict = (fixKey?: ConflictFinding['fixKey']) => {
    if (!fixKey) return;
    if (fixKey === 'enable-system-server') {
      onEnableSystemServer();
      onToast('Enabled System-Server Spoofs');
    } else if (fixKey === 'disable-script-only') {
      updatePif({ scriptOnlyMode: false }, 'PIF script-only mode turned off');
      onToast('Disabled Script only mode');
    } else if (fixKey === 'enable-rom-clean') {
      onChange({ romFingerprintClean: true }, 'Enabled ROM Fingerprint Cleaner');
      onToast('Enabled ROM Fingerprint Cleaner');
    } else if (fixKey === 'disable-spoof-provider') {
      updatePif({ spoofProvider: false }, 'Disabled PIF Spoof Provider to avoid KeyMint clash');
      onToast('Disabled PIF Spoof Provider');
    }
  };

  const targetAppsList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const configuredPkgNames = new Set([
      ...Object.keys(config.targetAppModes),
      'com.google.android.gms',
      'com.android.vending',
      'com.google.android.gsf',
    ]);
    return packages
      .filter((pkg) => {
        if (systemAppsOnly && pkg.category !== 'system') return false;
        if (!showAllApps && !q && !configuredPkgNames.has(pkg.packageName)) return false;
        if (q) {
          return (
            pkg.displayName.toLowerCase().includes(q) ||
            pkg.packageName.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const aOn = config.targetAppEnabled[a.packageName] ? 1 : 0;
        const bOn = config.targetAppEnabled[b.packageName] ? 1 : 0;
        if (aOn !== bOn) return bOn - aOn;
        return a.displayName.localeCompare(b.displayName);
      });
  }, [packages, searchQuery, systemAppsOnly, showAllApps, config.targetAppModes, config.targetAppEnabled]);

  const setTargetEnabled = (pkgName: string, next: boolean) => {
    onChange({
      targetAppEnabled: { ...config.targetAppEnabled, [pkgName]: next },
      targetAppModes: {
        ...config.targetAppModes,
        [pkgName]: config.targetAppModes[pkgName] ?? 'auto',
      },
    });
  };

  const setTargetMode = (pkgName: string, mode: TargetAppMode) => {
    onChange(
      {
        targetAppModes: { ...config.targetAppModes, [pkgName]: mode },
        targetAppEnabled: {
          ...config.targetAppEnabled,
          [pkgName]: mode === 'skip' ? false : true,
        },
      },
      `Keybox target ${pkgName} -> ${mode.toUpperCase()}`
    );
  };

  const handleSelectAllVisible = () => {
    const allOn = targetAppsList.every((p) => config.targetAppEnabled[p.packageName]);
    const nextEnabled = { ...config.targetAppEnabled };
    const nextModes = { ...config.targetAppModes };
    for (const p of targetAppsList) {
      nextEnabled[p.packageName] = !allOn;
      if (!nextModes[p.packageName]) nextModes[p.packageName] = 'auto';
    }
    onChange({ targetAppEnabled: nextEnabled, targetAppModes: nextModes });
    onToast(allOn ? 'Deselected visible apps' : `Selected ${targetAppsList.length} apps`);
  };

  const handleResetTargets = () => {
    onChange(
      {
        targetAppModes: {
          'com.google.android.gms': 'auto',
          'com.android.vending': 'auto',
          'com.google.android.gsf': 'auto',
        },
        targetAppEnabled: {
          'com.google.android.gms': true,
          'com.android.vending': true,
          'com.google.android.gsf': true,
        },
      },
      'Reset CustomMyKeymint target apps to GMS defaults'
    );
    onToast('Target apps reset to GMS defaults');
  };

  const pifJsonText = useMemo(() => buildPifJson(config.pif), [config.pif]);

  const tabItems: { id: IntegritySubTab; label: string }[] = [
    { id: 'hub', label: 'Hub' },
    { id: 'pif', label: 'PIF Fix' },
    { id: 'keybox', label: 'Keybox' },
    { id: 'targets', label: `Targets (${configuredCount})` },
  ];

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Integrity & Keybox"
      subtitle="Specter · CustomMyKeymint (OMK) · Play Integrity Fix v4.10-inject-s · Target Apps"
      maxWidthClass="md:max-w-[580px]"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".xml,text/xml,application/xml"
        className="hidden"
        onChange={handleKeyboxFile}
      />

      <div className="space-y-4">
        {/* Segmented Sub-Tab Navigation */}
        <div className="grid grid-cols-4 gap-1 rounded-2xl bg-[var(--bg-surface-subtle)] p-1">
          {tabItems.map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`h-9 rounded-xl text-[11.5px] font-bold transition-all ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* ==================== HUB (Integrity Box Dashboard Layout) ==================== */}
        {subTab === 'hub' && (
          <div className="space-y-4">
            {/* Master status strip */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-bold text-[var(--text-primary)]">
                    {config.enabled ? 'Integrity Engine Active' : 'Integrity Engine Paused'}
                  </div>
                  <div className="truncate text-[11.5px] text-[var(--text-secondary)]">
                    {activeKeybox?.name ?? 'No keybox'} · {configuredCount} target apps · Patch {config.liveSecurityPatch}
                  </div>
                </div>
              </div>
              <ToggleSwitch
                label="Integrity & Keybox master toggle"
                checked={config.enabled}
                onChange={(next) =>
                  onChange({ enabled: next }, `Integrity & Keybox ${next ? 'enabled' : 'paused'}`)
                }
              />
            </div>

            {/* QUICK ACTIONS */}
            <div className="space-y-2">
              <div className="px-1 text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                Quick Actions
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <HubPillButton
                  icon={<Shield className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
                  title="Play Integrity"
                  subtitle="v4.10-inject-s · Fetch & flags"
                  onClick={() => setSubTab('pif')}
                />
                <HubPillButton
                  icon={<Lock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />}
                  title="Bootloader Spoof"
                  subtitle={config.bootloaderLockedSpoof ? `Locked · ${config.verifiedBootState}` : 'Unlocked'}
                  active={config.bootloaderLockedSpoof}
                  onClick={() => {
                    onChange(
                      { bootloaderLockedSpoof: !config.bootloaderLockedSpoof },
                      `Bootloader locked spoof -> ${!config.bootloaderLockedSpoof}`
                    );
                    onToast(
                      !config.bootloaderLockedSpoof
                        ? 'Bootloader spoofed as LOCKED (green)'
                        : 'Bootloader spoof disabled'
                    );
                  }}
                />
              </div>
            </div>

            {/* CONFIGURATION */}
            <div className="space-y-2">
              <div className="px-1 text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                Configuration
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <HubPillButton
                  icon={<KeyRound className="h-4 w-4 text-sky-600 dark:text-sky-400" />}
                  title="Module Settings"
                  subtitle={`Watch: ${config.scopeWatchMode} · StrongBox`}
                  onClick={() => setSubTab('keybox')}
                />
                <HubPillButton
                  icon={
                    config.developerModeHidden ? (
                      <EyeOff className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Code2 className="h-4 w-4 text-[var(--text-secondary)]" />
                    )
                  }
                  title="Developer Mode"
                  subtitle={config.developerModeHidden ? 'Hidden from apps' : 'Visible · tap to hide'}
                  active={config.developerModeHidden}
                  onClick={() => {
                    onChange(
                      { developerModeHidden: !config.developerModeHidden },
                      `Developer Mode hidden -> ${!config.developerModeHidden}`
                    );
                    onToast(
                      !config.developerModeHidden
                        ? 'Developer Mode hidden from target apps'
                        : 'Developer Mode visibility restored'
                    );
                  }}
                />
                <HubPillButton
                  icon={<Upload className="h-4 w-4 text-violet-600 dark:text-violet-400" />}
                  title="Import Keybox"
                  subtitle={uploadingXml ? 'Validating XML...' : 'Upload local .xml'}
                  onClick={() => fileInputRef.current?.click()}
                />
                <HubPillButton
                  icon={<Download className="h-4 w-4 text-teal-600 dark:text-teal-400" />}
                  title="Get Keybox"
                  subtitle={generatingRkp ? 'Creating RKP...' : 'Local RKP keybox'}
                  onClick={handleGenerateRkp}
                />
              </div>
            </div>

            {/* SPOOFING */}
            <div className="space-y-2">
              <div className="px-1 text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                Spoofing
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <HubPillButton
                  icon={<Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400" />}
                  title="ROM Spoofing"
                  subtitle={config.romFingerprintClean ? 'Cleaner active' : 'Off · tap to enable'}
                  active={config.romFingerprintClean}
                  onClick={() => {
                    onChange({ romFingerprintClean: !config.romFingerprintClean });
                    onToast(
                      !config.romFingerprintClean
                        ? 'ROM Fingerprint Cleaner enabled'
                        : 'ROM Fingerprint Cleaner off'
                    );
                  }}
                />
                <HubPillButton
                  icon={<Layers className="h-4 w-4 text-blue-600 dark:text-blue-400" />}
                  title="Prop Spoofing"
                  subtitle={config.pif.spoofProps ? 'PIF Props ON' : 'PIF Props OFF'}
                  active={config.pif.spoofProps}
                  onClick={() => {
                    updatePif({ spoofProps: !config.pif.spoofProps });
                    onToast(`PIF Spoof Props -> ${!config.pif.spoofProps ? 'ON' : 'OFF'}`);
                  }}
                />
                <div className="col-span-2">
                  <HubPillButton
                    icon={<Smartphone className="h-4 w-4 text-[var(--accent-text)]" />}
                    title="Manage Target Apps (Per-App Spoofing)"
                    subtitle={`${configuredCount} apps configured · Auto / Leaf / Cert / Skip`}
                    onClick={() => setSubTab('targets')}
                  />
                </div>
              </div>
            </div>

            {/* MAINTENANCE */}
            <div className="space-y-2">
              <div className="px-1 text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                Maintenance
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <HubPillButton
                  icon={<FolderSearch className="h-4 w-4 text-rose-600 dark:text-rose-400" />}
                  title="Hide Sus Files"
                  subtitle={config.hideSusFilesEnabled ? 'Active (root/recovery)' : 'Off'}
                  active={config.hideSusFilesEnabled}
                  onClick={() => {
                    onChange({ hideSusFilesEnabled: !config.hideSusFilesEnabled });
                    onToast(
                      !config.hideSusFilesEnabled ? 'Hide Sus Files enabled' : 'Hide Sus Files off'
                    );
                  }}
                />
                <HubPillButton
                  icon={
                    warnConflictCount > 0 ? (
                      <ShieldAlert className="h-4 w-4 text-amber-500" />
                    ) : (
                      <Wrench className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    )
                  }
                  title="Conflicts"
                  subtitle={
                    warnConflictCount > 0
                      ? `${warnConflictCount} found`
                      : 'All checks clean'
                  }
                  onClick={() => setShowConflicts((v) => !v)}
                />
              </div>

              {showConflicts && (
                <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3">
                  {conflictFindings.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-start justify-between gap-2.5 rounded-xl bg-[var(--bg-surface)] p-2.5"
                    >
                      <div className="flex min-w-0 items-start gap-2">
                        {f.severity === 'warn' ? (
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                        ) : f.severity === 'ok' ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                        ) : (
                          <Shield className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
                        )}
                        <div className="min-w-0">
                          <div className="text-[12px] font-bold text-[var(--text-primary)]">
                            {f.title}
                          </div>
                          <div className="text-[11px] leading-snug text-[var(--text-secondary)]">
                            {f.detail}
                          </div>
                        </div>
                      </div>
                      {f.actionLabel && f.fixKey && (
                        <button
                          type="button"
                          onClick={() => handleFixConflict(f.fixKey)}
                          className="shrink-0 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1 text-[10.5px] font-bold text-[var(--accent-text)]"
                        >
                          {f.actionLabel}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* RESOURCES */}
            <div className="space-y-2">
              <div className="px-1 text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                Resources &amp; Config Exports
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleExportToml('injector')}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  <FileCode2 className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>injector.toml</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportToml('config')}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  <FileCode2 className="h-3.5 w-3.5 text-emerald-500" />
                  <span>config.toml</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportToml('pif')}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
                >
                  <Download className="h-3.5 w-3.5 text-sky-500" />
                  <span>pif.json</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== PIF (Play Integrity Fix v4.10-inject-s) ==================== */}
        {subTab === 'pif' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-0.5">
              <div>
                <span className="text-[16px] font-extrabold text-[var(--text-primary)]">
                  Play Integrity Fix
                </span>{' '}
                <span className="font-mono-tech text-[11.5px] font-semibold text-[var(--text-muted)]">
                  v4.10-inject-s
                </span>
              </div>
              <span className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400">
                {config.pif.model}
              </span>
            </div>

            {/* Top Action Row matching reference screenshot */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={fetchingPif}
                onClick={handleFetchPif}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-[12.5px] font-bold text-white shadow-sm disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${fetchingPif ? 'animate-spin' : ''}`} />
                <span>{fetchingPif ? 'Fetching...' : 'Fetch'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPifJson((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] px-4 text-[12.5px] font-bold text-[var(--text-primary)]"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>{showPifJson ? 'Hide' : 'View'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !config.pif.scriptOnlyMode;
                  updatePif({ scriptOnlyMode: next }, `PIF script only mode -> ${next}`);
                  appendPifLogs([
                    makeLog(next ? 'warn' : 'info', `Script only mode ${next ? 'ENABLED' : 'DISABLED'}`),
                  ]);
                }}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-[12px] font-semibold transition-colors ${
                  config.pif.scriptOnlyMode
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                {config.pif.scriptOnlyMode ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <X className="h-3.5 w-3.5" />
                )}
                <span>Script only mode</span>
              </button>
            </div>

            {/* Optional pif.json Inspector */}
            {showPifJson && (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-zinc-950 p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono-tech text-[10.5px] font-bold text-zinc-400">
                    /data/adb/modules/playintegrityfix/pif.json
                  </span>
                  <button
                    type="button"
                    onClick={() => handleExportToml('pif')}
                    className="rounded-md bg-zinc-800 px-2 py-0.5 text-[10px] font-bold text-zinc-200 hover:bg-zinc-700"
                  >
                    Download
                  </button>
                </div>
                <pre className="font-mono-tech max-h-40 overflow-auto text-[10.5px] leading-relaxed text-emerald-300">
                  {pifJsonText}
                </pre>
              </div>
            )}

            {/* Exact 6 Toggle Rows matching Play Integrity Fix v4.10-inject-s */}
            <div className="space-y-1.5">
              {(
                [
                  { key: 'spoofBuild', label: 'Spoof Build', badge: null },
                  { key: 'spoofBuildPlayStore', label: 'Spoof Build', badge: 'Play Store' },
                  { key: 'spoofProps', label: 'Spoof Props', badge: null },
                  { key: 'spoofProvider', label: 'Spoof Provider', badge: null },
                  { key: 'spoofSignature', label: 'Spoof Signature', badge: null },
                  { key: 'spoofSdkPlayStore', label: 'Spoof Sdk', badge: 'Play Store' },
                ] as const
              ).map((item) => {
                const checked = config.pif[item.key];
                return (
                  <div
                    key={item.key}
                    className="flex min-h-[50px] items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                        {item.label}
                      </span>
                      {item.badge && (
                        <span className="rounded-md bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                          ▸ {item.badge}
                        </span>
                      )}
                    </div>
                    <ToggleSwitch
                      label={`${item.label}${item.badge ? ` ${item.badge}` : ''}`}
                      checked={checked}
                      onChange={(next) => {
                        updatePif({ [item.key]: next } as Partial<PifConfig>);
                        appendPifLogs([
                          makeLog(
                            next ? 'ok' : 'info',
                            `${item.label}${item.badge ? ` [${item.badge}]` : ''} -> ${next ? 'true' : 'false'}`
                          ),
                        ]);
                      }}
                    />
                  </div>
                );
              })}
            </div>

            {/* Live Terminal Output Log */}
            <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-zinc-950">
              <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-3 py-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                  <Terminal className="h-3.5 w-3.5" />
                  <span>Output Log</span>
                </div>
                <button
                  type="button"
                  onClick={() => updatePif({ logs: [] })}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>clear</span>
                </button>
              </div>
              <div className="font-mono-tech max-h-40 min-h-[112px] space-y-1 overflow-y-auto p-3 text-[11px] leading-relaxed">
                {config.pif.logs.length === 0 ? (
                  <div className="text-zinc-500">Log cleared. Tap Fetch to pull a fresh fingerprint.</div>
                ) : (
                  config.pif.logs.map((entry) => (
                    <div
                      key={entry.id}
                      className={
                        entry.level === 'ok'
                          ? 'text-emerald-400'
                          : entry.level === 'warn'
                            ? 'text-amber-300'
                            : entry.level === 'err'
                              ? 'text-rose-400'
                              : 'text-zinc-300'
                      }
                    >
                      <span className="text-zinc-500">[{entry.time}]</span> {entry.text}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== KEYBOX (CustomMyKeymint / OMK + Specter) ==================== */}
        {subTab === 'keybox' && (
          <div className="space-y-4">
            {/* Actions Bar */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={uploadingXml}
                onClick={() => fileInputRef.current?.click()}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl text-[11.5px] font-bold text-white shadow-sm disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingXml ? '...' : 'Upload XML'}</span>
              </button>
              <button
                type="button"
                disabled={generatingRkp}
                onClick={handleGenerateRkp}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] text-[11.5px] font-bold text-[var(--text-primary)] disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Local RKP</span>
              </button>
              <button
                type="button"
                disabled={syncingPatch}
                onClick={handleSyncSecurityPatch}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] text-[11.5px] font-bold text-[var(--text-primary)] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncingPatch ? 'animate-spin' : ''}`} />
                <span>Sync Patch</span>
              </button>
            </div>

            {/* Keybox Inventory */}
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                  Installed Keyboxes ({config.keyboxRecords.length})
                </span>
                <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                  Bulletin: {config.liveSecurityPatch}
                </span>
              </div>
              <div className="space-y-2">
                {config.keyboxRecords.map((kb) => {
                  const isActive = kb.id === config.activeKeyboxId;
                  return (
                    <div
                      key={kb.id}
                      className={`rounded-2xl border p-3 transition-colors ${
                        isActive
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onChange(
                              {
                                activeKeyboxId: kb.id,
                                keyboxStatus: kb.status === 'revoked' ? 'revoked' : 'valid',
                                keyboxSource:
                                  kb.source === 'upload'
                                    ? 'custom_xml'
                                    : kb.source === 'aosp'
                                      ? 'aosp'
                                      : 'community_catalog',
                              },
                              `Active keybox -> ${kb.name}`
                            )
                          }
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-1.5">
                            <FileKey2 className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                            <span className="truncate text-[13px] font-bold text-[var(--text-primary)]">
                              {kb.name}
                            </span>
                            {isActive && (
                              <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold text-white uppercase">
                                Active
                              </span>
                            )}
                          </div>
                          <div className="font-mono-tech mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-[var(--text-secondary)]">
                            <span>RSA:{kb.hasRsa ? `${kb.rsaCertCount}c` : '—'}</span>
                            <span>EC:{kb.hasEc ? `${kb.ecCertCount}c` : '—'}</span>
                            <span>SHA:{kb.sha256Preview}</span>
                            <span
                              className={
                                kb.status === 'valid'
                                  ? 'font-bold text-emerald-600 dark:text-emerald-400'
                                  : kb.status === 'warning'
                                    ? 'font-bold text-amber-500'
                                    : 'font-bold text-rose-500'
                              }
                            >
                              {kb.status.toUpperCase()}
                            </span>
                          </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={checkingKbId === kb.id}
                            onClick={() => handleCheckRevocation(kb)}
                            aria-label={`Check revocation for ${kb.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--accent-text)]"
                          >
                            <RefreshCw
                              className={`h-3.5 w-3.5 ${checkingKbId === kb.id ? 'animate-spin' : ''}`}
                            />
                          </button>
                          {config.keyboxRecords.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDeleteKeybox(kb)}
                              aria-label={`Delete ${kb.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-rose-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Verified Boot & Scope Watch */}
            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
                Verified Boot State
                <select
                  value={config.verifiedBootState}
                  onChange={(e) =>
                    onChange({
                      verifiedBootState: e.target.value as SpecterConfig['verifiedBootState'],
                    })
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)]"
                >
                  <option value="green">Green (Verified)</option>
                  <option value="yellow">Yellow (Custom Key)</option>
                  <option value="orange">Orange (Unlocked)</option>
                </select>
              </label>
              <label className="text-[11px] font-semibold text-[var(--text-secondary)]">
                Scope Watch Mode
                <select
                  value={config.scopeWatchMode}
                  onChange={(e) =>
                    onChange({
                      scopeWatchMode: e.target.value as SpecterConfig['scopeWatchMode'],
                    })
                  }
                  className="mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 text-[12px] font-semibold text-[var(--text-primary)]"
                >
                  <option value="inotify">inotify (Instant)</option>
                  <option value="polling">Polling</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </label>
            </div>

            {/* CustomMyKeymint & Specter Deep Toggles */}
            <div className="space-y-2.5 rounded-2xl bg-[var(--bg-surface-subtle)] p-3.5">
              <div className="text-[10px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                CustomMyKeymint &amp; Specter Hooks
              </div>
              {(
                [
                  { key: 'teeSimulatorEnabled', label: 'TEESimulator', desc: 'Emulate hardware keystore attestation' },
                  { key: 'strongBoxMaskEnabled', label: 'StrongBox Feature Mask', desc: 'System-level StrongBox feature flags (OMK)' },
                  { key: 'rkpLocalSigningEnabled', label: 'RKP Local Keybox Signing', desc: 'Sign remote key provisioning locally' },
                  { key: 'kmInstallKeyboxHook', label: 'KmInstallKeybox Hook', desc: 'Intercept KeyMint keybox installation calls' },
                  { key: 'widevineL1Spoof', label: 'Widevine L1 Spoof', desc: 'Preserve HD DRM security level status' },
                  { key: 'romFingerprintClean', label: 'ROM Fingerprint Cleaner', desc: 'Strip ro.lineage.* / ro.crdroid.* prefixes' },
                  { key: 'autoReplaceRevoked', label: 'Auto-Replace Revoked', desc: 'Fallback cleanly if CRL marks active key revoked' },
                  { key: 'bootHardening', label: 'Boot Hardening', desc: 'Hide recovery & unlocked bootloader props' },
                  { key: 'hideRecoveryFolders', label: 'Hide Recovery Folders', desc: 'Mask TWRP / OrangeFox / custom recovery paths' },
                ] as const
              ).map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                      {item.label}
                    </div>
                    <div className="text-[10.5px] text-[var(--text-muted)]">{item.desc}</div>
                  </div>
                  <ToggleSwitch
                    label={item.label}
                    checked={Boolean(config[item.key])}
                    onChange={(next) =>
                      onChange({ [item.key]: next } as Partial<SpecterConfig>)
                    }
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleExportToml('injector')}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[12px] font-bold text-[var(--text-primary)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>injector.toml</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportToml('config')}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[12px] font-bold text-[var(--text-primary)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>config.toml</span>
              </button>
            </div>
          </div>
        )}

        {/* ==================== TARGETS (Manage target apps — Auto / Leaf / Cert / Skip) ==================== */}
        {subTab === 'targets' && (
          <div className="space-y-3">
            {/* Header Summary Card matching screenshot */}
            <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)]">
                <Shield className="h-5 w-5" />
              </span>
              <div>
                <div className="text-[15px] font-extrabold text-[var(--text-primary)]">
                  Manage target apps
                </div>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  {configuredCount} {configuredCount === 1 ? 'app' : 'apps'} configured
                </div>
              </div>
            </div>

            {/* Search bar */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search apps"
                aria-label="Search target apps"
                className="h-10 w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] pl-10 pr-4 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            {/* 2x2 Action Pills matching screenshot */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSystemAppsOnly((v) => !v)}
                className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-full text-[12px] font-bold transition-colors ${
                  systemAppsOnly
                    ? 'text-white'
                    : 'bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]'
                }`}
                style={systemAppsOnly ? { backgroundColor: 'var(--accent)' } : undefined}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>System apps</span>
              </button>
              <button
                type="button"
                onClick={handleSelectAllVisible}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[var(--bg-surface-subtle)] text-[12px] font-bold text-[var(--text-primary)] hover:opacity-90"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Select all</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAllApps((v) => !v)}
                className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-full text-[12px] font-bold transition-colors ${
                  showAllApps
                    ? 'text-white'
                    : 'bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]'
                }`}
                style={showAllApps ? { backgroundColor: 'var(--accent)' } : undefined}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{showAllApps ? 'Showing all apps' : 'Add user apps'}</span>
              </button>
              <button
                type="button"
                onClick={handleResetTargets}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[var(--bg-surface-subtle)] text-[12px] font-bold text-[var(--text-primary)] hover:opacity-90"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>

            {/* App cards with toggle + 4-mode segmented selector (Auto | Leaf | Cert | Skip) */}
            <div className="space-y-2.5">
              {targetAppsList.slice(0, 30).map((pkg) => {
                const enabled = Boolean(config.targetAppEnabled[pkg.packageName]);
                const mode = (config.targetAppModes[pkg.packageName] ?? 'auto') as TargetAppMode;
                return (
                  <div
                    key={pkg.id}
                    className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3"
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold text-white"
                          style={{ backgroundColor: pkg.iconBg }}
                        >
                          {pkg.iconLabel}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[13.5px] font-bold text-[var(--text-primary)]">
                              {pkg.displayName}
                            </span>
                            {pkg.category === 'system' && (
                              <span className="shrink-0 rounded-md bg-rose-500/18 px-1.5 py-0.5 text-[9px] font-extrabold text-rose-600 dark:text-rose-300 uppercase">
                                SYS
                              </span>
                            )}
                          </div>
                          <div className="font-mono-tech truncate text-[10.5px] text-[var(--text-muted)]">
                            {pkg.packageName}
                          </div>
                        </div>
                      </div>
                      <ToggleSwitch
                        label={`Include ${pkg.displayName} in keybox scope`}
                        checked={enabled}
                        onChange={(next) => setTargetEnabled(pkg.packageName, next)}
                      />
                    </div>

                    {/* 4-segment mode bar */}
                    <div className="grid grid-cols-4 overflow-hidden rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)]">
                      {(['auto', 'leaf', 'cert', 'skip'] as TargetAppMode[]).map((m, idx) => {
                        const selected = mode === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setTargetMode(pkg.packageName, m)}
                            className={`flex h-8 items-center justify-center gap-1 text-[11.5px] font-bold capitalize transition-colors ${
                              idx > 0 ? 'border-l border-[var(--border-subtle)]' : ''
                            } ${
                              selected
                                ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {selected && <Check className="h-3 w-3" />}
                            <span>{m}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {targetAppsList.length === 0 && (
                <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-[12px] text-[var(--text-muted)]">
                  No matching apps. Clear your search or tap &quot;Add user apps&quot;.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}

function HubPillButton({
  icon,
  title,
  subtitle,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[58px] w-full items-center gap-2 rounded-2xl border px-2.5 py-2 text-left transition-all active:scale-[0.98] ${
        active
          ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]/55'
          : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] hover:border-[var(--border-strong)]'
      }`}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface)] shadow-xs">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[12px] font-bold leading-tight text-[var(--text-primary)]">
          {title}
        </span>
        <span className="block truncate text-[10.5px] leading-tight text-[var(--text-secondary)]">
          {subtitle}
        </span>
      </span>
    </button>
  );
}
