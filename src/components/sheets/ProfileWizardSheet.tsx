import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Globe,
  RefreshCw,
  Search,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ANDROID_VERSION_OPTIONS,
  REGIONAL_PRESETS,
  TIMEZONE_OPTIONS,
} from '../../data/regions';
import type {
  DeviceProfile,
  PackageEntry,
  RegionalPreset,
  SpoofProfile,
  SpoofProfileIdentity,
} from '../../types/copg';
import { generateCoherentIdentity, inferDisplaySpecs } from '../../utils/profileSync';
import { BottomSheet, ToggleSwitch } from '../ui/Primitives';

interface ProfileWizardSheetProps {
  open: boolean;
  initialProfile: SpoofProfile | null;
  devices: DeviceProfile[];
  packages: PackageEntry[];
  onClose: () => void;
  onSave: (profile: SpoofProfile, applyImmediately: boolean) => void;
}

type WizardStep = 1 | 2 | 3;

export function ProfileWizardSheet({
  open,
  initialProfile,
  devices,
  packages,
  onClose,
  onSave,
}: ProfileWizardSheetProps) {
  const selectableDevices = useMemo(
    () => devices.filter((d) => !d.isSystem && !d.isRandom),
    [devices]
  );

  const [step, setStep] = useState<WizardStep>(1);
  const [deviceQuery, setDeviceQuery] = useState('');
  const [showExperimental, setShowExperimental] = useState(false);

  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [profileName, setProfileName] = useState('');
  const [androidVersion, setAndroidVersion] = useState('16');
  const [regionIso, setRegionIso] = useState('US');
  const [language, setLanguage] = useState('en-US');
  const [timeZone, setTimeZone] = useState('America/New_York');
  const [carrierName, setCarrierName] = useState('T-Mobile');
  const [mccMnc, setMccMnc] = useState('310 260');
  const [appliedPackageIds, setAppliedPackageIds] = useState<string[]>([]);
  const [keepOriginalGsfId, setKeepOriginalGsfId] = useState(false);
  const [idFieldsCount, setIdFieldsCount] = useState(14);
  const [identity, setIdentity] = useState<SpoofProfileIdentity | null>(null);

  // Sub-modals
  const [regionModalOpen, setRegionModalOpen] = useState(false);
  const [regionQuery, setRegionQuery] = useState('');
  const [regionFilterSimOnly, setRegionFilterSimOnly] = useState(false);

  const [appsModalOpen, setAppsModalOpen] = useState(false);
  const [appsQuery, setAppsQuery] = useState('');

  // Sync draft when sheet opens
  React.useEffect(() => {
    if (!open) return;
    setStep(1);
    setDeviceQuery('');
    setRegionModalOpen(false);
    setAppsModalOpen(false);
    setRegionQuery('');
    setAppsQuery('');

    if (initialProfile) {
      setSelectedDeviceId(initialProfile.deviceProfileId);
      setProfileName(initialProfile.name);
      setAndroidVersion(initialProfile.androidVersion);
      setRegionIso(initialProfile.countryCode);
      setLanguage(initialProfile.language);
      setTimeZone(initialProfile.timeZone);
      setCarrierName(initialProfile.carrierName);
      setMccMnc(initialProfile.mccMnc);
      setAppliedPackageIds(initialProfile.appliedPackageIds);
      setKeepOriginalGsfId(initialProfile.keepOriginalGsfId);
      setIdFieldsCount(initialProfile.idFieldsCount || 14);
      setShowExperimental(Boolean(initialProfile.isExperimental));
      const matchedDev = selectableDevices.find((d) => d.id === initialProfile.deviceProfileId) ?? selectableDevices[0];
      const matchedReg = REGIONAL_PRESETS.find((r) => r.iso === initialProfile.countryCode) ?? REGIONAL_PRESETS[0];
      setIdentity(
        initialProfile.identity ??
          generateCoherentIdentity(
            matchedDev ?? { brand: initialProfile.brand, name: initialProfile.deviceName },
            matchedReg,
            initialProfile.mccMnc
          )
      );
    } else {
      const defDevice =
        selectableDevices.find((d) => d.id.includes('pixel')) ?? selectableDevices[0];
      const defRegion = REGIONAL_PRESETS[0];
      const defMcc = defRegion.simTemplates[0]?.mccMnc ?? '310 260';
      setSelectedDeviceId(defDevice?.id ?? '');
      setProfileName(defDevice ? `${defDevice.name} — ${defRegion.iso}` : 'New Profile');
      setAndroidVersion(defDevice?.androidVersion ?? '16');
      setRegionIso(defRegion.iso);
      setLanguage(defRegion.locale);
      setTimeZone(defRegion.timeZone);
      setCarrierName(defRegion.simTemplates[0]?.carrierName ?? 'T-Mobile');
      setMccMnc(defMcc);
      setAppliedPackageIds(packages.slice(0, 3).map((p) => p.id));
      setKeepOriginalGsfId(false);
      setIdFieldsCount(22);
      setShowExperimental(false);
      if (defDevice) {
        setIdentity(generateCoherentIdentity(defDevice, defRegion, defMcc));
      }
    }
  }, [open, initialProfile, selectableDevices, packages]);

  const selectedDevice =
    selectableDevices.find((d) => d.id === selectedDeviceId) ?? selectableDevices[0];
  const selectedRegion: RegionalPreset =
    REGIONAL_PRESETS.find((r) => r.iso === regionIso) ?? REGIONAL_PRESETS[0];
  const androidMeta =
    ANDROID_VERSION_OPTIONS.find((a) => a.version === androidVersion) ??
    ANDROID_VERSION_OPTIONS[0];

  const filteredDevices = useMemo(() => {
    const q = deviceQuery.trim().toLowerCase();
    return selectableDevices.filter((d) => {
      if (!showExperimental && d.isCustom) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.brand.toLowerCase().includes(q) ||
        d.device.toLowerCase().includes(q) ||
        d.cpu.toLowerCase().includes(q)
      );
    });
  }, [selectableDevices, deviceQuery, showExperimental]);

  const groupedDevices = useMemo(() => {
    const groups: Record<string, DeviceProfile[]> = {};
    for (const d of filteredDevices) {
      const key = d.brand || 'Other';
      if (!groups[key]) groups[key] = [];
      groups[key].push(d);
    }
    return Object.entries(groups);
  }, [filteredDevices]);

  const filteredRegions = useMemo(() => {
    const q = regionQuery.trim().toLowerCase();
    return REGIONAL_PRESETS.filter((r) => {
      if (regionFilterSimOnly && r.simTemplates.length === 0) return false;
      if (!q) return true;
      return (
        r.country.toLowerCase().includes(q) ||
        r.iso.toLowerCase().includes(q) ||
        r.timeZone.toLowerCase().includes(q) ||
        r.locale.toLowerCase().includes(q)
      );
    });
  }, [regionQuery, regionFilterSimOnly]);

  const filteredPackages = useMemo(() => {
    const q = appsQuery.trim().toLowerCase();
    if (!q) return packages;
    return packages.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        p.packageName.toLowerCase().includes(q)
    );
  }, [packages, appsQuery]);

  const regenerateCoherent = (
    dev: DeviceProfile | undefined = selectedDevice,
    reg: RegionalPreset = selectedRegion,
    mcc: string = mccMnc
  ) => {
    if (!dev) return;
    setIdentity(generateCoherentIdentity(dev, reg, mcc));
  };

  const handleSelectRegion = (region: RegionalPreset) => {
    setRegionIso(region.iso);
    setLanguage(region.locale);
    setTimeZone(region.timeZone);
    const nextCarrier = region.simTemplates[0]?.carrierName ?? 'Auto Carrier';
    const nextMcc = region.simTemplates[0]?.mccMnc ?? '001 01';
    setCarrierName(nextCarrier);
    setMccMnc(nextMcc);
    if (!initialProfile && selectedDevice) {
      setProfileName(`${selectedDevice.name} — ${region.iso}`);
    }
    regenerateCoherent(selectedDevice, region, nextMcc);
    setRegionModalOpen(false);
  };

  const handleToggleApp = (pkgId: string) => {
    setAppliedPackageIds((prev) =>
      prev.includes(pkgId) ? prev.filter((id) => id !== pkgId) : [...prev, pkgId]
    );
  };

  const handleFinish = () => {
    if (!selectedDevice) return;
    const disp = inferDisplaySpecs(selectedDevice);
    const finalIdentity =
      identity ?? generateCoherentIdentity(selectedDevice, selectedRegion, mccMnc);
    const profile: SpoofProfile = {
      id: initialProfile?.id ?? `prof-${Date.now()}`,
      name: profileName.trim() || `${selectedDevice.name} — ${selectedRegion.iso}`,
      deviceProfileId: selectedDevice.id,
      deviceName: selectedDevice.name,
      brand: selectedDevice.brand,
      codename: selectedDevice.device,
      processor: selectedDevice.cpu,
      androidVersion: androidMeta.version,
      sdk: androidMeta.sdk,
      countryCode: selectedRegion.iso,
      countryName: selectedRegion.country,
      countryFlag: selectedRegion.flag,
      language: language.trim() || selectedRegion.locale,
      timeZone,
      carrierName: carrierName.trim() || 'Telekom',
      mccMnc: mccMnc.trim() || '262 01',
      securityPatch: androidMeta.patch,
      displayResolution: disp.res,
      displayPpi: disp.ppi,
      displayRefreshHz: disp.hz,
      idFieldsCount,
      keepOriginalGsfId,
      appliedPackageIds,
      gpsPointSet: initialProfile?.gpsPointSet ?? Boolean(finalIdentity.latitude || finalIdentity.longitude),
      identity: finalIdentity,
      isExperimental: Boolean(selectedDevice.isCustom || showExperimental),
      createdAt: initialProfile?.createdAt ?? new Date().toISOString(),
    };
    onSave(profile, true);
    onClose();
  };

  const stepMeta: { n: WizardStep; title: string }[] = [
    { n: 1, title: 'Device' },
    { n: 2, title: 'Identifiers' },
    { n: 3, title: 'Review' },
  ];

  const displaySpecs = selectedDevice
    ? inferDisplaySpecs(selectedDevice)
    : { res: '1344×2992', ppi: 486, hz: 120 };

  return (
    <>
      <BottomSheet
        open={open}
        onClose={onClose}
        title={initialProfile ? 'Edit profile' : 'Create profile'}
        subtitle={`Step ${step} of 3 · ${stepMeta[step - 1].title}`}
        maxWidthClass="md:max-w-[600px]"
        footer={
          <div className="flex items-center gap-2.5">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s - 1) as WizardStep)}
                className="inline-flex h-11 items-center gap-1 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-[13px] font-semibold text-[var(--text-primary)]"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="h-11 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-[13px] font-semibold text-[var(--text-primary)]"
              >
                Cancel
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                disabled={!selectedDevice}
                onClick={() => setStep((s) => (s + 1) as WizardStep)}
                className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl text-[13px] font-bold text-white disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <span>Continue</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 text-[13px] font-bold text-white hover:bg-emerald-700"
              >
                <Check className="h-4 w-4" />
                <span>Save and apply</span>
              </button>
            )}
          </div>
        }
      >
        <div className="space-y-4">
          {/* Step Progress Bar */}
          <div className="grid grid-cols-3 gap-2">
            {stepMeta.map((item) => {
              const active = step === item.n;
              const done = step > item.n;
              return (
                <button
                  key={item.n}
                  type="button"
                  onClick={() => {
                    if (item.n < step || selectedDevice) setStep(item.n);
                  }}
                  className="text-left"
                >
                  <div
                    className={`h-1.5 w-full rounded-full transition-colors ${
                      done
                        ? 'bg-emerald-500'
                        : active
                          ? ''
                          : 'bg-[var(--bg-surface-subtle)]'
                    }`}
                    style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                  />
                  <div
                    className={`mt-1.5 text-[11px] font-bold ${
                      active || done ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {item.n}. {item.title}
                  </div>
                </button>
              );
            })}
          </div>

          {/* STEP 1: DEVICE */}
          {step === 1 && (
            <div className="space-y-3.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={deviceQuery}
                  onChange={(e) => setDeviceQuery(e.target.value)}
                  placeholder="Search model, codename, or chip..."
                  aria-label="Search device templates"
                  className="h-11 w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] pl-10 pr-4 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  <div>
                    <div className="text-[12.5px] font-semibold text-[var(--text-primary)]">
                      Experimental community templates
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Include custom &amp; user-created device profiles
                    </div>
                  </div>
                </div>
                <ToggleSwitch
                  label="Experimental community templates"
                  checked={showExperimental}
                  onChange={setShowExperimental}
                />
              </div>

              <div className="max-h-[340px] space-y-4 overflow-y-auto pr-1">
                {groupedDevices.map(([brand, list]) => (
                  <div key={brand} className="space-y-1.5">
                    <div className="px-1 text-[10.5px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                      {brand} ({list.length})
                    </div>
                    {list.map((dev) => {
                      const active = dev.id === selectedDeviceId;
                      return (
                        <button
                          key={dev.id}
                          type="button"
                          onClick={() => {
                            setSelectedDeviceId(dev.id);
                            setAndroidVersion(dev.androidVersion);
                            if (!initialProfile) {
                              setProfileName(`${dev.name} — ${selectedRegion.iso}`);
                            }
                          }}
                          className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 text-left transition-all ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-subtle)]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                                active
                                  ? 'text-white'
                                  : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                              }`}
                              style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                            >
                              <Smartphone className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-[13.5px] font-bold text-[var(--text-primary)]">
                                  {dev.name}
                                </span>
                                <span className="rounded-md bg-[var(--bg-surface-subtle)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-secondary)]">
                                  Android {dev.androidVersion}
                                </span>
                              </div>
                              <div className="font-mono-tech mt-0.5 truncate text-[11px] text-[var(--text-muted)]">
                                {dev.device} · {dev.cpu}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                              active
                                ? 'border-[var(--accent)] bg-[var(--accent)]'
                                : 'border-[var(--border-strong)]'
                            }`}
                          >
                            {active && <span className="h-2 w-2 rounded-full bg-white" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))}
                {groupedDevices.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-[12px] text-[var(--text-muted)]">
                    No matching device templates found.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: IDENTIFIERS */}
          {step === 2 && selectedDevice && (
            <div className="space-y-3.5">
              {/* Selected Device Card */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Smartphone className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-bold text-[var(--text-primary)]">
                      {selectedDevice.name}
                    </div>
                    <div className="font-mono-tech truncate text-[11px] text-[var(--text-secondary)]">
                      {selectedDevice.device} · {selectedDevice.cpu}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => regenerateCoherent()}
                    aria-label="Regenerate hardware identifiers"
                    title="Coherent Randomize"
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="h-8 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-bold text-[var(--text-primary)]"
                  >
                    Change
                  </button>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                  Profile name
                </span>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[13px] font-semibold text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                    Android version
                  </span>
                  <select
                    value={androidVersion}
                    onChange={(e) => setAndroidVersion(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[13px] font-semibold text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    {ANDROID_VERSION_OPTIONS.map((a) => (
                      <option key={a.version} value={a.version}>
                        Android {a.version} (API {a.sdk})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                    Profile language
                  </span>
                  <input
                    type="text"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    placeholder="en-US"
                    className="font-mono-tech h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </label>
              </div>

              {/* Regional Profile Trigger */}
              <div className="space-y-1">
                <span className="text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                  Regional profile
                </span>
                <button
                  type="button"
                  onClick={() => setRegionModalOpen(true)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-3 text-left transition-colors hover:bg-[var(--bg-surface-subtle)]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="text-[22px] leading-none">{selectedRegion.flag}</span>
                    <div className="min-w-0">
                      <div className="truncate text-[13.5px] font-bold text-[var(--text-primary)]">
                        {selectedRegion.country} ({selectedRegion.iso})
                      </div>
                      <div className="font-mono-tech truncate text-[11px] text-[var(--text-muted)]">
                        {selectedRegion.locale} · {selectedRegion.timeZone} · {selectedRegion.utcOffset}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                </button>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                  Time zone
                </span>
                <select
                  value={timeZone}
                  onChange={(e) => setTimeZone(e.target.value)}
                  className="font-mono-tech h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12.5px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  {TIMEZONE_OPTIONS.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </label>

              {/* Carrier & MCC/MNC */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold tracking-wider text-[var(--text-muted)] uppercase">
                  Carrier
                </span>
                {selectedRegion.simTemplates.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedRegion.simTemplates.map((sim) => {
                      const active = carrierName === sim.carrierName && mccMnc === sim.mccMnc;
                      return (
                        <button
                          key={sim.mccMnc}
                          type="button"
                          onClick={() => {
                            setCarrierName(sim.carrierName);
                            setMccMnc(sim.mccMnc);
                          }}
                          className={`rounded-xl border px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {sim.carrierName} · {sim.mccMnc}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={carrierName}
                    onChange={(e) => setCarrierName(e.target.value)}
                    placeholder="Carrier name"
                    className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12.5px] text-[var(--text-primary)]"
                  />
                  <input
                    type="text"
                    value={mccMnc}
                    onChange={(e) => setMccMnc(e.target.value)}
                    placeholder="MCC MNC"
                    className="font-mono-tech h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[12.5px] text-[var(--text-primary)]"
                  />
                </div>
              </div>

              {/* Coherent Generated Hardware & Location Identity */}
              {identity && (
                <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold tracking-wider text-[var(--text-muted)] uppercase">
                      Coherent Identity Values
                    </span>
                    <button
                      type="button"
                      onClick={() => regenerateCoherent()}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-surface)] px-2 py-1 text-[10.5px] font-semibold text-[var(--accent-text)]"
                    >
                      <RefreshCw className="h-3 w-3" /> Coherent Randomize
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[var(--text-secondary)]">IMEI 1 (Luhn)</span>
                      <input
                        type="text"
                        value={identity.imei1}
                        onChange={(e) => setIdentity({ ...identity, imei1: e.target.value })}
                        className="font-mono-tech mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[var(--text-secondary)]">Serial Number</span>
                      <input
                        type="text"
                        value={identity.serial}
                        onChange={(e) => setIdentity({ ...identity, serial: e.target.value })}
                        className="font-mono-tech mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[var(--text-secondary)]">Wi-Fi MAC</span>
                      <input
                        type="text"
                        value={identity.wifiMac}
                        onChange={(e) => setIdentity({ ...identity, wifiMac: e.target.value })}
                        className="font-mono-tech mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px]"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[var(--text-secondary)]">IMSI ({selectedRegion.iso})</span>
                      <input
                        type="text"
                        value={identity.imsi}
                        onChange={(e) => setIdentity({ ...identity, imsi: e.target.value })}
                        className="font-mono-tech mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px]"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: REVIEW & SAVE */}
          {step === 3 && selectedDevice && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
                <div className="mb-3 flex items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Smartphone className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-[15px] font-extrabold text-[var(--text-primary)]">
                      {profileName || selectedDevice.name}
                    </div>
                    <div className="truncate text-[12px] text-[var(--text-secondary)]">
                      {selectedDevice.name} · {idFieldsCount} ID fields
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-[var(--bg-surface)] p-3 text-[12px]">
                  <div>
                    <div className="text-[10.5px] font-semibold text-[var(--text-muted)]">Android</div>
                    <div className="font-semibold text-[var(--text-primary)]">
                      {androidMeta.version} (SDK {androidMeta.sdk})
                    </div>
                  </div>
                  <div>
                    <div className="text-[10.5px] font-semibold text-[var(--text-muted)]">Applied apps</div>
                    <div className="font-semibold text-[var(--text-primary)]">
                      {appliedPackageIds.length} apps
                    </div>
                  </div>
                  <div>
                    <div className="text-[10.5px] font-semibold text-[var(--text-muted)]">Country</div>
                    <div className="font-semibold text-[var(--text-primary)]">
                      {selectedRegion.flag} {selectedRegion.iso} · {language}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10.5px] font-semibold text-[var(--text-muted)]">Profile carrier</div>
                    <div className="font-semibold text-[var(--text-primary)]">
                      {carrierName} · {mccMnc}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10.5px] font-semibold text-[var(--text-muted)]">Time zone</div>
                    <div className="truncate font-mono-tech text-[11.5px] font-semibold text-[var(--text-primary)]">
                      {timeZone}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10.5px] font-semibold text-[var(--text-muted)]">Security patch</div>
                    <div className="font-mono-tech text-[11.5px] font-semibold text-[var(--text-primary)]">
                      {androidMeta.patch}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10.5px] font-semibold text-[var(--text-muted)]">Processor</div>
                    <div className="truncate font-semibold text-[var(--text-primary)]">
                      {selectedDevice.cpu}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10.5px] font-semibold text-[var(--text-muted)]">Display</div>
                    <div className="font-mono-tech text-[11px] font-semibold text-[var(--text-primary)]">
                      {displaySpecs.res} · {displaySpecs.ppi} ppi · {displaySpecs.hz} Hz
                    </div>
                  </div>
                </div>
              </div>

              {/* Apply to apps button */}
              <button
                type="button"
                onClick={() => setAppsModalOpen(true)}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3.5 text-left hover:bg-[var(--bg-surface-subtle)]"
              >
                <div>
                  <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
                    Apply to apps
                  </div>
                  <div className="text-[12px] text-[var(--text-secondary)]">
                    Selected: {appliedPackageIds.length} of {packages.length} apps
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
              </button>

              {/* Keep Google's original GSF ID */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
                <div>
                  <div className="text-[13px] font-bold text-[var(--text-primary)]">
                    Keep Google&apos;s original GSF ID
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    Prevents Play Services sign-in prompts on scoped apps
                  </div>
                </div>
                <ToggleSwitch
                  label="Keep Google's original GSF ID"
                  checked={keepOriginalGsfId}
                  onChange={setKeepOriginalGsfId}
                />
              </div>
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Regional Profile Searchable Modal */}
      {regionModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm md:items-center md:p-4">
          <div className="flex max-h-[82vh] w-full flex-col overflow-hidden rounded-t-[26px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl md:max-w-[480px] md:rounded-[26px]">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <h3 className="text-[16px] font-bold text-[var(--text-primary)]">
                  Regional profile
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRegionModalOpen(false)}
                aria-label="Close regional picker"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 border-b border-[var(--border-subtle)] px-5 py-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={regionQuery}
                  onChange={(e) => setRegionQuery(e.target.value)}
                  placeholder="Search country, ISO, locale, or timezone..."
                  className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] pl-9 pr-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRegionFilterSimOnly(false)}
                  className={`rounded-xl px-3 py-1.5 text-[11.5px] font-bold ${
                    !regionFilterSimOnly
                      ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                      : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  All countries ({REGIONAL_PRESETS.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRegionFilterSimOnly(true)}
                  className={`rounded-xl px-3 py-1.5 text-[11.5px] font-bold ${
                    regionFilterSimOnly
                      ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                      : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  With SIM template
                </button>
              </div>
            </div>

            <div className="flex-1 divide-y divide-[var(--border-subtle)] overflow-y-auto px-2 py-1">
              {filteredRegions.map((reg) => {
                const active = reg.iso === regionIso;
                return (
                  <button
                    key={reg.iso}
                    type="button"
                    onClick={() => handleSelectRegion(reg)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-[var(--bg-surface-subtle)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="text-[22px] leading-none">{reg.flag}</span>
                      <div className="min-w-0">
                        <div className="truncate text-[13.5px] font-bold text-[var(--text-primary)]">
                          {reg.country}{' '}
                          <span className="font-mono-tech text-[11px] font-normal text-[var(--text-muted)]">
                            {reg.iso}
                          </span>
                        </div>
                        <div className="font-mono-tech truncate text-[11px] text-[var(--text-muted)]">
                          {reg.locale} · {reg.timeZone} · {reg.utcOffset}
                        </div>
                      </div>
                    </div>
                    {active && (
                      <Check className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Apply to Apps Multi-Select Modal */}
      {appsModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm md:items-center md:p-4">
          <div className="flex max-h-[82vh] w-full flex-col overflow-hidden rounded-t-[26px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl md:max-w-[480px] md:rounded-[26px]">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
              <div>
                <h3 className="text-[16px] font-bold text-[var(--text-primary)]">
                  Apply to apps
                </h3>
                <p className="text-[12px] text-[var(--text-secondary)]">
                  Selected: {appliedPackageIds.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAppsModalOpen(false)}
                aria-label="Close app picker"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="border-b border-[var(--border-subtle)] px-5 py-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={appsQuery}
                  onChange={(e) => setAppsQuery(e.target.value)}
                  placeholder="Search apps or package name..."
                  className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] pl-9 pr-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 divide-y divide-[var(--border-subtle)] overflow-y-auto px-2 py-1">
              {filteredPackages.map((pkg) => {
                const checked = appliedPackageIds.includes(pkg.id);
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => handleToggleApp(pkg.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--bg-surface-subtle)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold text-white"
                        style={{ backgroundColor: pkg.iconBg }}
                      >
                        {pkg.iconLabel}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                          {pkg.displayName}
                        </div>
                        <div className="font-mono-tech truncate text-[11px] text-[var(--text-muted)]">
                          {pkg.packageName}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${
                        checked
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                          : 'border-[var(--border-strong)]'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="border-t border-[var(--border-subtle)] p-4">
              <button
                type="button"
                onClick={() => setAppsModalOpen(false)}
                className="h-10 w-full rounded-xl text-[13px] font-bold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Done ({appliedPackageIds.length} selected)
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
