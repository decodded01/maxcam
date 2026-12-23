import React, { useMemo, useState } from 'react';
import {
  Smartphone,
  Box,
  Search,
  Plus,
  Share2,
  Pencil,
  Trash2,
  Play,
  CloudCog,
  Filter,
  SlidersHorizontal,
  Shuffle,
  Cpu,
  BatteryCharging,
  ShieldCheck,
  MapPin,
} from 'lucide-react';
import type { DeviceProfile, LibraryTab, PackageEntry, PackageFilter } from '../../types/copg';
import { countAppsPerDevice, countTotalSpoofs, filterDevices, filterPackages } from '../../utils/copgLogic';
import { AppIconBadge } from '../ui/Primitives';

interface LibraryScreenProps {
  activeSubTab: LibraryTab;
  onChangeSubTab: (tab: LibraryTab) => void;
  devices: DeviceProfile[];
  packages: PackageEntry[];
  strings: Record<string, string>;
  onOpenBackupSync: () => void;
  onAddDevice: () => void;
  onEditDevice: (device: DeviceProfile) => void;
  onDeleteDevice: (device: DeviceProfile) => void;
  onShareDevice: (device: DeviceProfile) => void;
  onAddPackage: () => void;
  onEditPackage: (pkg: PackageEntry) => void;
  onDeletePackage: (pkg: PackageEntry) => void;
  onLaunchPackage: (pkg: PackageEntry) => void;
}

const PACKAGE_FILTERS: { id: PackageFilter; label: string }[] = [
  { id: 'default', label: 'Default' },
  { id: 'all', label: 'All' },
  { id: 'installed', label: 'Installed' },
  { id: 'blocked', label: 'Blocked' },
  { id: 'cpu', label: 'CPU' },
  { id: 'gpu', label: 'GPU' },
  { id: 'battery', label: 'Battery' },
  { id: 'hidden', label: 'Hidden' },
  { id: 'location', label: 'Location' },
  { id: 'proxy', label: 'Proxy' },
  { id: 'sensor', label: 'Sensor' },
];

export function LibraryScreen({
  activeSubTab,
  onChangeSubTab,
  devices,
  packages,
  strings,
  onOpenBackupSync,
  onAddDevice,
  onEditDevice,
  onDeleteDevice,
  onShareDevice,
  onAddPackage,
  onEditPackage,
  onDeletePackage,
  onLaunchPackage,
}: LibraryScreenProps) {
  const [deviceQuery, setDeviceQuery] = useState('');
  const [brandFilter, setBrandFilter] = useState('All brands');
  const [deviceSort, setDeviceSort] = useState<'default' | 'name' | 'apps'>('default');

  const [packageQuery, setPackageQuery] = useState('');
  const [packageFilter, setPackageFilter] = useState<PackageFilter>('default');

  const brands = useMemo(() => {
    const unique = Array.from(new Set(devices.filter((d) => !d.isSystem && !d.isRandom).map((d) => d.brand)));
    return ['All brands', ...unique.sort()];
  }, [devices]);

  const appCounts = useMemo(() => countAppsPerDevice(packages), [packages]);
  const deviceNameById = useMemo(
    () => Object.fromEntries(devices.map((d) => [d.id, d.name])),
    [devices]
  );

  const visibleDevices = useMemo(
    () => filterDevices(devices, deviceQuery, brandFilter, deviceSort, appCounts),
    [devices, deviceQuery, brandFilter, deviceSort, appCounts]
  );

  const visiblePackages = useMemo(
    () => filterPackages(packages, packageQuery, packageFilter, deviceNameById),
    [packages, packageQuery, packageFilter, deviceNameById]
  );

  const cycleSort = () => {
    setDeviceSort((prev) => (prev === 'default' ? 'apps' : prev === 'apps' ? 'name' : 'default'));
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between px-0.5">
        <h1 className="text-[28px] font-extrabold tracking-tight text-[var(--text-primary)]">
          {strings.library}
        </h1>
        <button
          type="button"
          onClick={onOpenBackupSync}
          aria-label="Backup and Sync"
          title="Backup & Sync"
          className="copg-card flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-primary)] transition-colors hover:text-[var(--accent-text)]"
        >
          <CloudCog className="h-[19px] w-[19px]" />
        </button>
      </div>

      {/* Segmented switcher: Devices | Packages */}
      <div
        role="tablist"
        aria-label="Library sections"
        className="copg-card grid grid-cols-2 rounded-2xl p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'devices'}
          onClick={() => onChangeSubTab('devices')}
          className={`flex h-10 items-center justify-center gap-2 rounded-xl text-[14px] font-semibold transition-all whitespace-nowrap ${
            activeSubTab === 'devices'
              ? 'bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Smartphone className="h-4 w-4" />
          <span>{strings.devices}</span>
          <span className="tabular-nums text-[12px] font-medium text-[var(--text-muted)]">
            {devices.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'packages'}
          onClick={() => onChangeSubTab('packages')}
          className={`flex h-10 items-center justify-center gap-2 rounded-xl text-[14px] font-semibold transition-all whitespace-nowrap ${
            activeSubTab === 'packages'
              ? 'bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Box className="h-4 w-4" />
          <span>{strings.packages}</span>
          <span className="tabular-nums text-[12px] font-medium text-[var(--text-muted)]">
            {packages.length}
          </span>
        </button>
      </div>

      {activeSubTab === 'devices' ? (
        <div className="space-y-3.5">
          {/* Search + Add */}
          <div className="flex items-center gap-2.5">
            <div className="copg-card flex flex-1 items-center gap-2.5 rounded-2xl px-3.5 py-2.5">
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              <input
                type="text"
                value={deviceQuery}
                onChange={(e) => setDeviceQuery(e.target.value)}
                placeholder="Search devices..."
                aria-label="Search devices"
                className="w-full bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={onAddDevice}
              className="flex h-[44px] shrink-0 items-center gap-1.5 rounded-2xl px-4 text-[14px] font-semibold text-white shadow-sm transition-colors hover:opacity-95 whitespace-nowrap"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="h-4 w-4" />
              <span>{strings.add}</span>
            </button>
          </div>

          {/* Sort & Brand filters */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={cycleSort}
              className="copg-card inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:text-[var(--accent-text)] whitespace-nowrap"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <span>
                {deviceSort === 'default' ? 'Default' : deviceSort === 'apps' ? 'Most apps' : 'A–Z'}
              </span>
            </button>

            <label className="copg-card relative inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[13px] font-medium text-[var(--text-primary)]">
              <Filter className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <select
                value={brandFilter}
                onChange={(e) => setBrandFilter(e.target.value)}
                aria-label="Filter by brand"
                className="cursor-pointer bg-transparent pr-2 text-[13px] font-medium text-[var(--text-primary)] focus:outline-none"
              >
                {brands.map((b) => (
                  <option key={b} value={b} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                    {b}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Device Cards */}
          {visibleDevices.length === 0 ? (
            <div className="copg-card rounded-[22px] p-8 text-center">
              <p className="text-[15px] font-semibold text-[var(--text-primary)]">No matching devices</p>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                Try clearing your search or selecting All brands.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {visibleDevices.map((device) => {
                const count = appCounts[device.id] ?? 0;
                return (
                  <div
                    key={device.id}
                    className="copg-card flex items-center justify-between gap-3 rounded-[20px] px-4 py-3.5 transition-colors"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                        style={{
                          backgroundColor: device.isSystem || device.isRandom ? 'var(--accent-soft)' : 'var(--bg-surface-subtle)',
                          color: device.isSystem || device.isRandom ? 'var(--accent-text)' : 'var(--text-secondary)',
                        }}
                      >
                        {device.isRandom ? (
                          <Shuffle className="h-[18px] w-[18px]" />
                        ) : (
                          <Smartphone className="h-[18px] w-[18px]" />
                        )}
                      </span>

                      <div className="min-w-0">
                        <div className="truncate text-[15px] font-semibold text-[var(--text-primary)]">
                          {device.name}
                        </div>
                        <div className="mt-0.5 truncate text-[12px] text-[var(--text-secondary)]">
                          {device.isSystem || device.isRandom
                            ? `${device.note ?? device.model} · ${count} ${count === 1 ? 'app' : 'apps'}`
                            : `${device.model} · ${device.cpu} · ${count} ${count === 1 ? 'app' : 'apps'}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onShareDevice(device)}
                        aria-label={`Export ${device.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
                      >
                        <Share2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditDevice(device)}
                        aria-label={`Edit ${device.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--accent-text)]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      {!device.isSystem && !device.isRandom && (
                        <button
                          type="button"
                          onClick={() => onDeleteDevice(device)}
                          aria-label={`Delete ${device.name}`}
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* Search + Add */}
          <div className="flex items-center gap-2.5">
            <div className="copg-card flex flex-1 items-center gap-2.5 rounded-2xl px-3.5 py-2.5">
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              <input
                type="text"
                value={packageQuery}
                onChange={(e) => setPackageQuery(e.target.value)}
                placeholder="Search packages..."
                aria-label="Search packages"
                className="w-full bg-transparent text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={onAddPackage}
              className="flex h-[44px] shrink-0 items-center gap-1.5 rounded-2xl px-4 text-[14px] font-semibold text-white shadow-sm transition-colors hover:opacity-95 whitespace-nowrap"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="h-4 w-4" />
              <span>{strings.add}</span>
            </button>
          </div>

          {/* Filter pills row */}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
            {PACKAGE_FILTERS.map((f) => {
              const active = packageFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setPackageFilter(f.id)}
                  className={`h-8 shrink-0 rounded-xl px-3 text-[12px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'text-white shadow-sm'
                      : 'copg-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                  style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {/* Package Cards */}
          {visiblePackages.length === 0 ? (
            <div className="copg-card rounded-[22px] p-8 text-center">
              <p className="text-[15px] font-semibold text-[var(--text-primary)]">No matching packages</p>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                Adjust your search or switch the active filter.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
              {visiblePackages.map((pkg) => {
                const profileName = deviceNameById[pkg.deviceProfileId] ?? 'This Device';
                const totalSpoofs = countTotalSpoofs(pkg.spoof);
                return (
                  <div
                    key={pkg.id}
                    className={`copg-card flex items-center justify-between gap-3 rounded-[20px] px-3.5 py-3 transition-opacity ${
                      pkg.blocked ? 'opacity-65' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onEditPackage(pkg)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <AppIconBadge bg={pkg.iconBg} label={pkg.iconLabel} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
                          <span className="truncate">{profileName}</span>
                          {totalSpoofs > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span style={{ color: 'var(--accent-text)' }}>
                                {totalSpoofs} {totalSpoofs === 1 ? 'spoof' : 'spoofs'}
                              </span>
                            </>
                          )}
                          {pkg.blocked && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-rose-500">Blocked</span>
                            </>
                          )}
                        </div>
                        <div className="truncate text-[15px] font-semibold text-[var(--text-primary)]">
                          {pkg.displayName}
                        </div>
                        <div className="font-mono-tech flex items-center gap-2 truncate text-[11px] text-[var(--text-muted)]">
                          <span className="truncate">{pkg.packageName}</span>
                          {(pkg.spoof.cpuSpoof || pkg.spoof.blockCpu) && (
                            <Cpu className="h-3 w-3 shrink-0 text-[var(--accent-text)]" aria-label="CPU spoof" />
                          )}
                          {pkg.spoof.batterySpoof && (
                            <BatteryCharging className="h-3 w-3 shrink-0 text-amber-500" aria-label="Battery spoof" />
                          )}
                          {pkg.spoof.hideOtherApps && (
                            <ShieldCheck className="h-3 w-3 shrink-0 text-emerald-500" aria-label="Apps hidden" />
                          )}
                          {pkg.spoof.fakeLocation && (
                            <MapPin className="h-3 w-3 shrink-0 text-sky-500" aria-label="Fake location" />
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onLaunchPackage(pkg)}
                        aria-label={`Test launch ${pkg.displayName}`}
                        title="Launch with spoofed profile"
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-emerald-500"
                      >
                        <Play className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditPackage(pkg)}
                        aria-label={`Edit ${pkg.displayName}`}
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--accent-text)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePackage(pkg)}
                        aria-label={`Delete ${pkg.displayName}`}
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
