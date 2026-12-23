import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Home,
  Library,
  Smartphone,
  Settings,
  Sun,
  Moon,
  MapPin,
  Terminal,
  Shield,
} from 'lucide-react';
import {
  createDefaultSpoof,
  NEW_CONTENT_DEVICES,
  SYSTEM_INFO,
  UI_STRINGS,
} from './data/presets';
import type {
  AppSettings,
  CoordSystem,
  CopgPersistedState,
  DeepModulesState,
  DeviceProfile,
  GlobalHooksState,
  IntegrationModule,
  LibraryTab,
  PackageEntry,
  SavedPin,
  SpoofProfile,
  TabId,
  VirtualCameraState,
} from './types/copg';
import {
  countActivePatches,
  nowTimeLabel,
  runShellCommand,
  validateBackupPayload,
} from './utils/copgLogic';
import {
  buildDiagnosticBundleEntries,
  createDiagnosticZipBlob,
  triggerBlobDownload,
} from './utils/zipExporter';
import { generateAndroidStudioZipBlob } from './utils/androidStudioExporter';
import { syncActiveProfileAcrossState } from './utils/profileSync';
import { downloadTextFile, getDefaultState, loadState, saveState } from './utils/storage';
import {
  fetchBackendState,
  fetchKeyboxRecords,
  fetchSharedMediaFiles,
  saveBackendState,
} from './utils/api';
import { HomeScreen } from './components/screens/HomeScreen';
import { CameraScreen } from './components/screens/CameraScreen';
import { LibraryScreen } from './components/screens/LibraryScreen';
import { DeviceScreen } from './components/screens/DeviceScreen';
import { SettingsScreen } from './components/screens/SettingsScreen';
import { EditPackageSheet } from './components/sheets/EditPackageSheet';
import { EditDeviceSheet } from './components/sheets/EditDeviceSheet';
import {
  CameraColorSheet,
  CameraEffectsSheet,
  CameraSettingsSheet,
} from './components/sheets/CameraSheets';
import { ProfileWizardSheet } from './components/sheets/ProfileWizardSheet';
import { FloatingCameraOverlay } from './components/ui/FloatingCameraOverlay';
import {
  AdvertisingIdSheet,
  AudioInfoSheet,
  GlobalImeiSheet,
  InstallPatchesSheet,
  WifiMacSheet,
} from './components/sheets/GlobalHookSheets';
import {
  AboutSheet,
  AccentPickerSheet,
  BackupSyncSheet,
  BugReportSheet,
  ConsoleSheet,
  HookStatusSheet,
  IntegrationsSheet,
  LanguagePickerSheet,
  ModePickerSheet,
  StylePickerSheet,
  WhatsNewSheet,
} from './components/sheets/DeveloperSheets';
import {
  EmulatorStealthSheet,
  GyroSensorSheet,
  HmaPrivacySheet,
} from './components/sheets/DeepModuleSheets';
import { NetworkStealthSheet } from './components/sheets/NetworkStealthSheet';
import { ImageExifInjectorSheet } from './components/sheets/ImageExifInjectorSheet';
import {
  IntegrityKeyboxSheet,
  type IntegritySubTab,
} from './components/sheets/IntegrityKeyboxSheet';
import { SetLocMapSheet } from './components/sheets/SetLocMapSheet';
import { ToastBanner } from './components/ui/Primitives';
import { OfflineIndicator, PWAInstallButton } from './components/ui/PWAInstall';

type SheetId =
  | null
  | 'edit-package'
  | 'edit-device'
  | 'install-patches'
  | 'global-imei'
  | 'wifi-mac'
  | 'advertising-id'
  | 'audio-info'
  | 'integrations'
  | 'console'
  | 'backup-sync'
  | 'hook-status'
  | 'mode-picker'
  | 'accent-picker'
  | 'style-picker'
  | 'language-picker'
  | 'whats-new'
  | 'about'
  | 'bug-report'
  | 'setloc'
  | 'gyro'
  | 'emulator'
  | 'specter'
  | 'network'
  | 'hma'
  | 'camera-color'
  | 'camera-effects'
  | 'camera-settings'
  | 'exif-injector'
  | 'profile-wizard';

export default function App() {
  const [state, setState] = useState<CopgPersistedState>(() => loadState());
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [librarySubTab, setLibrarySubTab] = useState<LibraryTab>('devices');
  const [activeSheet, setActiveSheet] = useState<SheetId>(null);
  const [integrityTab, setIntegrityTab] = useState<IntegritySubTab>('hub');
  const [setLocInitialTab, setSetLocInitialTab] = useState<'map' | 'signals'>('map');
  const [networkInitialTab, setNetworkInitialTab] = useState<'vpnhide' | 'proxy'>('vpnhide');
  const [editingPackage, setEditingPackage] = useState<{ entry: PackageEntry; isNew: boolean } | null>(null);
  const [editingDevice, setEditingDevice] = useState<{ entry: DeviceProfile; isNew: boolean } | null>(null);
  const [editingProfile, setEditingProfile] = useState<SpoofProfile | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const backendHydratedRef = useRef(false);

  const strings = UI_STRINGS[state.settings.language] ?? UI_STRINGS.en;

  // Listen for Google Maps Platform demo-key quota exceeded events (Case A)
  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Hydrate persisted state and real uploaded camera files from MaxCam backend
  useEffect(() => {
    let active = true;
    (async () => {
      const [remote, files, keyboxes] = await Promise.all([
        fetchBackendState(),
        fetchSharedMediaFiles(),
        fetchKeyboxRecords(),
      ]);
      if (!active) return;
      setState((prev) => {
        const mergedSpecterBase = {
          ...prev.deepModules.specter,
          ...(remote?.deepModules?.specter ?? {}),
          pif: {
            ...prev.deepModules.specter.pif,
            ...(remote?.deepModules?.specter?.pif ?? {}),
          },
        };
        const mergedKeyboxes =
          keyboxes && keyboxes.length > 0
            ? [
                ...keyboxes,
                ...mergedSpecterBase.keyboxRecords.filter(
                  (existing) => !keyboxes.some((k) => k.id === existing.id)
                ),
              ]
            : mergedSpecterBase.keyboxRecords;
        const mergeDevices = (remoteDevices?: DeviceProfile[]) => {
          if (!Array.isArray(remoteDevices) || remoteDevices.length === 0) return prev.devices;
          const seen = new Set(remoteDevices.map((d) => d.id));
          return [...remoteDevices, ...prev.devices.filter((d) => !seen.has(d.id))];
        };
        const upgradeProfiles = (rawProfiles: SpoofProfile[]) =>
          rawProfiles.map((prof) =>
            (prof.id === 'prof-pixel10-de' || prof.id === 'prof-pixel10-us') &&
            prof.deviceProfileId === 'pixel-9-pro-xl' &&
            prof.deviceName.includes('Pixel 10 Pro XL')
              ? { ...prof, deviceProfileId: 'pixel-10-pro-xl' }
              : prof
          );
        const next: CopgPersistedState = remote
          ? {
              ...prev,
              ...remote,
              devices: mergeDevices(remote.devices),
              settings: { ...prev.settings, ...(remote.settings ?? {}) },
              globalHooks: { ...prev.globalHooks, ...(remote.globalHooks ?? {}) },
              deepModules: {
                ...prev.deepModules,
                ...(remote.deepModules ?? {}),
                specter: {
                  ...mergedSpecterBase,
                  keyboxRecords: mergedKeyboxes,
                },
              },
              virtualCamera: {
                ...prev.virtualCamera,
                ...(remote.virtualCamera ?? {}),
                settings: {
                  ...prev.virtualCamera.settings,
                  ...(remote.virtualCamera?.settings ?? {}),
                },
                sharedFiles: files ?? remote.virtualCamera?.sharedFiles ?? prev.virtualCamera.sharedFiles,
              },
              spoofProfiles: Array.isArray(remote.spoofProfiles)
                ? upgradeProfiles(remote.spoofProfiles)
                : prev.spoofProfiles,
              activeProfileId:
                remote.activeProfileId !== undefined
                  ? remote.activeProfileId
                  : prev.activeProfileId,
            }
          : {
              ...prev,
              deepModules: {
                ...prev.deepModules,
                specter: { ...mergedSpecterBase, keyboxRecords: mergedKeyboxes },
              },
              virtualCamera: files
                ? { ...prev.virtualCamera, sharedFiles: files }
                : prev.virtualCamera,
            };
        const activeProf = next.activeProfileId
          ? next.spoofProfiles.find((p) => p.id === next.activeProfileId)
          : null;
        return activeProf ? syncActiveProfileAcrossState(next, activeProf) : next;
      });
      backendHydratedRef.current = true;
    })();
    return () => {
      active = false;
    };
  }, []);

  // Persist to localStorage immediately & sync to Express backend debounced
  useEffect(() => {
    saveState(state);
    if (!backendHydratedRef.current) return;
    const timer = window.setTimeout(() => {
      void saveBackendState(state);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [state]);

  // Apply theme mode (Light / OLED Black / Slate Dark / System), accent, style, and RTL direction
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const mode = state.settings.themeMode;
      const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      const isDark = mode === 'black' || mode === 'dark' || (mode === 'system' && prefersDark);

      root.classList.toggle('dark', isDark);
      root.classList.toggle('theme-dark', mode === 'dark');
      root.setAttribute('data-accent', state.settings.accent);
      root.setAttribute('data-style', state.settings.style);
      root.setAttribute('dir', state.settings.language === 'ar' ? 'rtl' : 'ltr');
    };

    apply();
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (mq && state.settings.themeMode === 'system') {
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [state.settings.themeMode, state.settings.accent, state.settings.style, state.settings.language]);

  const appendLog = useCallback((message: string, level: 'info' | 'debug' | 'warn' | 'error' | 'cmd' | 'out' = 'debug') => {
    setState((prev) => ({
      ...prev,
      logs: [
        ...prev.logs.slice(-149),
        {
          id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          time: nowTimeLabel(),
          level,
          message,
        },
      ],
    }));
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>, logMessage?: string) => {
      setState((prev) => {
        const nextSettings = { ...prev.settings, ...patch };
        const shouldLog = (nextSettings.debugLogs || patch.debugLogs !== undefined) && logMessage;
        return {
          ...prev,
          settings: nextSettings,
          logs: shouldLog
            ? [
                ...prev.logs.slice(-149),
                {
                  id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  time: nowTimeLabel(),
                  level: 'debug',
                  message: logMessage!,
                },
              ]
            : prev.logs,
        };
      });
    },
    []
  );

  const updateHooks = useCallback(
    (patch: Partial<GlobalHooksState>, logMessage?: string) => {
      setState((prev) => ({
        ...prev,
        globalHooks: { ...prev.globalHooks, ...patch },
        logs:
          prev.settings.debugLogs && logMessage
            ? [
                ...prev.logs.slice(-149),
                {
                  id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  time: nowTimeLabel(),
                  level: 'debug',
                  message: logMessage,
                },
              ]
            : prev.logs,
      }));
    },
    []
  );

  const updateDeepModule = useCallback(
    <K extends keyof DeepModulesState>(
      moduleKey: K,
      patch: Partial<DeepModulesState[K]>,
      logMessage?: string
    ) => {
      setState((prev) => ({
        ...prev,
        deepModules: {
          ...prev.deepModules,
          [moduleKey]: {
            ...prev.deepModules[moduleKey],
            ...patch,
          },
        },
        logs:
          prev.settings.debugLogs && logMessage
            ? [
                ...prev.logs.slice(-149),
                {
                  id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  time: nowTimeLabel(),
                  level: 'debug',
                  message: logMessage,
                },
              ]
            : prev.logs,
      }));
    },
    []
  );

  const handleTogglePatch = useCallback((id: string, next: boolean) => {
    setState((prev) => {
      const nextPatches = prev.globalHooks.installPatches.map((p) =>
        p.id === id ? { ...p, enabled: next } : p
      );
      const target = prev.globalHooks.installPatches.find((p) => p.id === id);
      return {
        ...prev,
        globalHooks: { ...prev.globalHooks, installPatches: nextPatches },
        logs: prev.settings.debugLogs
          ? [
              ...prev.logs.slice(-149),
              {
                id: `log-${Date.now()}`,
                time: nowTimeLabel(),
                level: 'debug',
                message: `Install Patch "${target?.title ?? id}" -> ${next ? 'ON' : 'OFF'}`,
              },
            ]
          : prev.logs,
      };
    });
  }, []);

  const handleQuickToggleTheme = () => {
    const next = state.settings.themeMode === 'light' ? 'black' : 'light';
    updateSettings({ themeMode: next }, `Theme switched to ${next}`);
    showToast(next === 'black' ? 'Switched to Black (OLED)' : 'Switched to Light (Paper)');
  };

  const deviceNameById = useMemo(
    () => Object.fromEntries(state.devices.map((d) => [d.id, d.name])),
    [state.devices]
  );

  const activePatchesCount = useMemo(
    () => countActivePatches(state.globalHooks.installPatches),
    [state.globalHooks.installPatches]
  );

  const hiddenAppsCount = useMemo(
    () => state.packages.filter((p) => p.spoof.hideOtherApps || p.spoof.hideModulePathKernel).length,
    [state.packages]
  );

  const fakeLocationCount = useMemo(
    () => state.packages.filter((p) => p.spoof.fakeLocation).length,
    [state.packages]
  );

  const activeProfile = useMemo(
    () =>
      state.activeProfileId
        ? state.spoofProfiles.find((p) => p.id === state.activeProfileId) ?? null
        : null,
    [state.activeProfileId, state.spoofProfiles]
  );

  const gpsSpoofingActive =
    state.deepModules.portalEnv.enabled || fakeLocationCount > 0;

  const updateCamera = useCallback(
    (updater: (prev: VirtualCameraState) => VirtualCameraState) => {
      setState((prev) => ({
        ...prev,
        virtualCamera: updater(prev.virtualCamera),
      }));
    },
    []
  );

  const handleSaveProfile = useCallback(
    (profile: SpoofProfile, applyImmediately: boolean) => {
      setState((prev) => {
        const exists = prev.spoofProfiles.some((p) => p.id === profile.id);
        const nextProfiles = exists
          ? prev.spoofProfiles.map((p) => (p.id === profile.id ? profile : p))
          : [profile, ...prev.spoofProfiles];
        const updatedBase = { ...prev, spoofProfiles: nextProfiles };
        if (applyImmediately || prev.activeProfileId === profile.id) {
          return syncActiveProfileAcrossState(updatedBase, profile);
        }
        return updatedBase;
      });
      appendLog(
        `Profile "${profile.name}" synced (${profile.deviceName}, ${profile.countryCode}, ${profile.appliedPackageIds.length} apps)`,
        'info'
      );
      showToast(applyImmediately ? `Active profile synced: ${profile.name}` : `Saved ${profile.name}`);
    },
    [appendLog, showToast]
  );

  const handleToggleProfile = useCallback(
    (profileId: string, next: boolean) => {
      setState((prev) => {
        if (next) {
          const target = prev.spoofProfiles.find((p) => p.id === profileId);
          return target
            ? syncActiveProfileAcrossState(prev, target)
            : { ...prev, activeProfileId: profileId };
        }
        return {
          ...prev,
          activeProfileId: prev.activeProfileId === profileId ? null : prev.activeProfileId,
        };
      });
      const target = state.spoofProfiles.find((p) => p.id === profileId);
      showToast(next ? `Profile synced: ${target?.name ?? 'On'}` : 'Profile turned off');
    },
    [state.spoofProfiles, showToast]
  );

  const handleDeleteProfile = useCallback(
    (profileId: string) => {
      setState((prev) => ({
        ...prev,
        spoofProfiles: prev.spoofProfiles.filter((p) => p.id !== profileId),
        activeProfileId: prev.activeProfileId === profileId ? null : prev.activeProfileId,
      }));
      showToast('Profile deleted');
    },
    [showToast]
  );

  const handleToggleEnv = useCallback(
    (kind: 'cells' | 'wifi' | 'bluetooth') => {
      setState((prev) => {
        const env = prev.deepModules.portalEnv;
        if (kind === 'cells') {
          return {
            ...prev,
            deepModules: {
              ...prev.deepModules,
              portalEnv: { ...env, cellSpoofEnabled: !env.cellSpoofEnabled },
            },
          };
        }
        if (kind === 'wifi') {
          const next = !(env.wifiSpoofEnabled ?? true);
          return {
            ...prev,
            deepModules: {
              ...prev.deepModules,
              portalEnv: { ...env, wifiSpoofEnabled: next },
            },
          };
        }
        const next = !(env.bluetoothSpoofEnabled ?? false);
        return {
          ...prev,
          deepModules: {
            ...prev.deepModules,
            portalEnv: { ...env, bluetoothSpoofEnabled: next },
          },
        };
      });
      showToast(`Toggled ${kind === 'cells' ? 'Cells' : kind === 'wifi' ? 'Wi-Fi' : 'Bluetooth'} spoofing`);
    },
    [showToast]
  );

  const handleToggleGpsSpoofing = useCallback(
    (next: boolean) => {
      setState((prev) => ({
        ...prev,
        deepModules: {
          ...prev.deepModules,
          portalEnv: { ...prev.deepModules.portalEnv, enabled: next },
        },
        spoofProfiles: prev.activeProfileId
          ? prev.spoofProfiles.map((p) =>
              p.id === prev.activeProfileId ? { ...p, gpsPointSet: next || p.gpsPointSet } : p
            )
          : prev.spoofProfiles,
      }));
      showToast(next ? 'GPS spoofing enabled' : 'GPS spoofing stopped');
    },
    [showToast]
  );

  const handleOpenAddDevice = () => {
    setEditingDevice({
      isNew: true,
      entry: {
        id: `custom-${Date.now()}`,
        name: '',
        brand: 'Custom',
        model: '',
        manufacturer: 'Custom',
        device: 'custom',
        board: 'pineapple',
        hardware: 'qcom',
        fingerprint: 'google/custom/custom:15/AP3A.241105.008/1:user/release-keys',
        buildId: 'AP3A.241105.008',
        androidVersion: '15',
        sdk: 35,
        securityPatch: '2026-10-05',
        cpu: 'Snapdragon 8 Gen 3',
        gpu: 'Adreno 750',
        maxFps: 120,
        isCustom: true,
      },
    });
    setActiveSheet('edit-device');
  };

  const handleSaveDevice = (device: DeviceProfile) => {
    setState((prev) => {
      const exists = prev.devices.some((d) => d.id === device.id);
      const nextDevices = exists
        ? prev.devices.map((d) => (d.id === device.id ? device : d))
        : [...prev.devices, device];
      return { ...prev, devices: nextDevices };
    });
    setActiveSheet(null);
    showToast(`Saved ${device.name}`);
    if (state.settings.debugLogs) appendLog(`Saved device profile: ${device.name}`);
  };

  const handleDeleteDevice = (device: DeviceProfile) => {
    setState((prev) => ({
      ...prev,
      devices: prev.devices.filter((d) => d.id !== device.id),
      packages: prev.packages.map((p) =>
        p.deviceProfileId === device.id ? { ...p, deviceProfileId: 'this-device' } : p
      ),
    }));
    showToast(`Deleted ${device.name}`);
  };

  const handleShareDevice = (device: DeviceProfile) => {
    downloadTextFile(`${device.id}.json`, JSON.stringify(device, null, 2));
    showToast(`Exported ${device.name}.json`);
  };

  const handleOpenAddPackage = () => {
    setEditingPackage({
      isNew: true,
      entry: {
        id: `pkg-${Date.now()}`,
        packageName: '',
        displayName: '',
        deviceProfileId: 'redmagic-9-pro',
        iconBg: '#5b52e5',
        iconLabel: 'AP',
        category: 'game',
        installed: true,
        blocked: false,
        enabled: true,
        spoof: createDefaultSpoof(),
      },
    });
    setActiveSheet('edit-package');
  };

  const handleSavePackage = (pkg: PackageEntry) => {
    setState((prev) => {
      const exists = prev.packages.some((p) => p.id === pkg.id);
      const nextPackages = exists
        ? prev.packages.map((p) => (p.id === pkg.id ? pkg : p))
        : [pkg, ...prev.packages];
      return { ...prev, packages: nextPackages };
    });
    setActiveSheet(null);
    showToast(`Saved ${pkg.displayName}`);
    if (state.settings.debugLogs) appendLog(`Updated package config: ${pkg.packageName}`);
  };

  const handleDeletePackage = (pkg: PackageEntry) => {
    setState((prev) => ({
      ...prev,
      packages: prev.packages.filter((p) => p.id !== pkg.id),
    }));
    showToast(`Removed ${pkg.displayName}`);
  };

  const handleLaunchPackage = (pkg: PackageEntry) => {
    const profileName = deviceNameById[pkg.deviceProfileId] ?? 'This Device';
    appendLog(`am start ${pkg.packageName} [profile=${profileName}]`, 'info');
    showToast(`Simulated launch: ${pkg.displayName} as ${profileName}`);
  };

  const handleRunCommand = (cmd: string) => {
    appendLog(`$ ${cmd}`, 'cmd');
    const result = runShellCommand(cmd, {
      devicesCount: state.devices.length,
      packagesCount: state.packages.length,
      activePatches: activePatchesCount,
      systemServerActive: state.globalHooks.systemServerSpoofs,
      moduleVersion: SYSTEM_INFO.moduleVersion,
      packageNames: state.packages.map((p) => p.packageName),
      deepModules: state.deepModules,
    });
    if (result.clear) {
      setState((prev) => ({ ...prev, logs: [] }));
      return;
    }
    result.lines.forEach((line) => appendLog(line, 'out'));
  };

  const handleApplyContentUpdate = () => {
    setState((prev) => {
      const existingIds = new Set(prev.devices.map((d) => d.id));
      const toAdd = NEW_CONTENT_DEVICES.filter((d) => !existingIds.has(d.id));
      return {
        ...prev,
        devices: [...prev.devices, ...toAdd],
        settings: { ...prev.settings, appliedContentUpdate: true, dismissedUpdateBanner: true },
      };
    });
    setActiveSheet(null);
    appendLog('Content update applied: +4 devices synced', 'info');
    showToast('Added 4 new device profiles to Library');
  };

  const handleApplyLocation = (
    lat: number,
    lng: number,
    label: string,
    packageIds: string[],
    meta?: { altitude: number; accuracy: number; coordSystem: CoordSystem; driftRadiusMeters: number }
  ) => {
    const idSet = new Set(packageIds);
    setState((prev) => ({
      ...prev,
      deepModules: {
        ...prev.deepModules,
        portalEnv: {
          ...prev.deepModules.portalEnv,
          enabled: true,
        },
      },
      spoofProfiles: prev.activeProfileId
        ? prev.spoofProfiles.map((p) =>
            p.id === prev.activeProfileId
              ? {
                  ...p,
                  gpsPointSet: true,
                  identity: p.identity
                    ? {
                        ...p.identity,
                        latitude: lat,
                        longitude: lng,
                        altitude: meta?.altitude ?? p.identity.altitude,
                        locationLabel: label,
                      }
                    : p.identity,
                }
              : p
          )
        : prev.spoofProfiles,
      packages: prev.packages.map((p) =>
        idSet.has(p.id)
          ? {
              ...p,
              spoof: {
                ...p.spoof,
                fakeLocation: true,
                latitude: lat,
                longitude: lng,
                locationLabel: label,
                ...(meta
                  ? {
                      altitude: meta.altitude,
                      accuracy: meta.accuracy,
                      coordSystem: meta.coordSystem,
                      driftRadiusMeters: meta.driftRadiusMeters,
                    }
                  : {}),
              },
            }
          : p
      ),
    }));
    appendLog(`SetLoc applied ${lat.toFixed(5)}, ${lng.toFixed(5)} (${label}) to ${packageIds.length} apps`, 'info');
    showToast(`Spoofed location applied to ${packageIds.length} apps`);
  };

  const handleAddSavedPin = useCallback(
    (pin: SavedPin) => {
      setState((prev) => ({ ...prev, savedPins: [pin, ...prev.savedPins] }));
      showToast(`Pinned ${pin.label}`);
    },
    [showToast]
  );

  const handleDeleteSavedPin = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, savedPins: prev.savedPins.filter((p) => p.id !== id) }));
      showToast('Removed saved pin');
    },
    [showToast]
  );

  const bundleInput = useMemo(
    () => ({
      systemInfo: SYSTEM_INFO,
      devices: state.devices,
      packages: state.packages,
      globalHooks: state.globalHooks,
      deepModules: state.deepModules,
      integrations: state.integrations,
      logs: state.logs,
      virtualCamera: state.virtualCamera,
    }),
    [state.devices, state.packages, state.globalHooks, state.deepModules, state.integrations, state.logs, state.virtualCamera]
  );

  const bundlePreview = useMemo(
    () => buildDiagnosticBundleEntries(bundleInput).preview,
    [bundleInput]
  );

  const handleDownloadDiagnosticZip = useCallback(async () => {
    try {
      setIsExportingZip(true);
      const { blob, filename, fileCount } = await createDiagnosticZipBlob(bundleInput);
      triggerBlobDownload(blob, filename);
      appendLog(`Exported diagnostic archive ${filename} (${fileCount} files)`, 'info');
      showToast(`Downloaded ${filename}`);
    } catch {
      showToast('Failed to generate ZIP archive');
    } finally {
      setIsExportingZip(false);
    }
  }, [bundleInput, appendLog, showToast]);

  const handleExportBugReport = () => {
    setActiveSheet('bug-report');
  };

  const handleExportAndroidStudio = useCallback(async () => {
    try {
      const targetUrl =
        typeof window !== 'undefined' && window.location.origin.startsWith('http')
          ? window.location.origin
          : 'https://localhost:3000/';
      const blob = await generateAndroidStudioZipBlob({
        appName: 'MaxCam',
        applicationId: 'com.maxcam.spoof',
        targetUrl,
        versionName: SYSTEM_INFO.moduleVersion,
      });
      triggerBlobDownload(blob, 'MaxCam-AndroidStudio.zip');
      appendLog('Exported Android Studio Kotlin wrapper project (MaxCam-AndroidStudio.zip)', 'info');
      showToast('Downloaded MaxCam-AndroidStudio.zip');
    } catch {
      showToast('Failed to export Android Studio project');
    }
  }, [appendLog, showToast]);

  const handleImportBackup = (raw: string) => {
    const check = validateBackupPayload(raw);
    if (!check.ok) {
      showToast(check.error);
      return;
    }
    setState((prev) => ({
      ...prev,
      devices: check.data.devices ?? prev.devices,
      packages: check.data.packages ?? prev.packages,
      globalHooks: check.data.globalHooks
        ? { ...prev.globalHooks, ...check.data.globalHooks }
        : prev.globalHooks,
      settings: check.data.settings
        ? { ...prev.settings, ...check.data.settings }
        : prev.settings,
    }));
    showToast('Backup restored successfully');
  };

  const handleCheckIntegration = (mod: IntegrationModule) => {
    setState((prev) => ({
      ...prev,
      integrations: prev.integrations.map((m) =>
        m.id === mod.id
          ? { ...m, status: m.status === 'active' ? 'update_needed' : 'active' }
          : m
      ),
    }));
    showToast(`${mod.name} status refreshed`);
  };

  const navItems: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: strings.home, icon: Home },
    { id: 'camera', label: strings.camera ?? 'Camera', icon: Camera },
    { id: 'library', label: strings.library, icon: Library },
    { id: 'device', label: strings.device, icon: Smartphone },
    { id: 'settings', label: strings.settings, icon: Settings },
  ];

  const isLight = state.settings.themeMode === 'light';
  const phonePreview = Boolean(state.settings.phonePreviewMode);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200">
      {gmpQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 border-b border-amber-500/40 bg-amber-500/15 px-4 py-2 text-center text-[12px] font-medium text-amber-900 backdrop-blur-md dark:text-amber-200"
        >
          Google Maps demo API quota exceeded for this session.{' '}
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline"
          >
            Learn how to resolve quota limits
          </a>
        </div>
      )}
      <div
        className={
          phonePreview
            ? 'phone-frame-container mx-auto my-0 flex min-h-screen w-full max-w-[420px] flex-col overflow-x-clip bg-[var(--bg-canvas)] sm:my-5 sm:min-h-[844px] sm:rounded-[40px] sm:border-[8px] sm:border-zinc-800 sm:shadow-2xl dark:sm:border-zinc-700'
            : 'mx-auto flex min-h-screen max-w-[1380px]'
        }
      >
        {/* Desktop Left Navigation Rail */}
        {!phonePreview && (
          <aside className="hidden w-[248px] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 px-4 py-6 backdrop-blur-md lg:flex">
            <div className="flex items-center justify-between px-2 pb-6">
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Shield className="h-5 w-5" />
                </span>
                <span className="text-[19px] font-extrabold tracking-tight text-[var(--text-primary)]">
                  MaxCam
                </span>
              </div>
              <button
                type="button"
                onClick={handleQuickToggleTheme}
                aria-label={isLight ? 'Switch to Black mode' : 'Switch to Light mode'}
                title={isLight ? 'Black (OLED) mode' : 'Light (Paper) mode'}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              >
                {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </button>
            </div>

            <nav className="flex-1 space-y-1" aria-label="Primary navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex h-11 w-full items-center gap-3 rounded-2xl px-3.5 text-[14px] font-semibold transition-colors ${
                      active
                        ? 'text-[var(--accent-text)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                    style={active ? { backgroundColor: 'var(--accent-soft)' } : undefined}
                  >
                    <Icon className="h-[19px] w-[19px]" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-4">
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={() => {
                  setSetLocInitialTab('map');
                  setActiveSheet('setloc');
                }}
                className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
              >
                <MapPin className="h-4 w-4 text-teal-500" />
                <span>SetLoc Map</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSheet('console')}
                className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-subtle)] hover:text-[var(--text-primary)]"
              >
                <Terminal className="h-4 w-4" />
                <span>Console</span>
              </button>
            </div>
          </aside>
        )}

        {/* Main Content Viewport */}
        <main
          className={
            phonePreview
              ? 'min-w-0 flex-1 overflow-x-clip px-4 pb-28 pt-4'
              : 'min-w-0 flex-1 overflow-x-clip px-4 pb-32 pt-5 sm:px-6 lg:px-10 lg:pb-12 lg:pt-8'
          }
        >
          <div className={phonePreview ? 'mx-auto min-w-0' : 'mx-auto max-w-[980px] min-w-0'}>
            {/* Subtle mobile quick theme toggle tucked right of top area on Home */}
            {activeTab === 'home' && (
              <div className={`mb-3 flex items-center justify-end ${phonePreview ? '' : 'lg:hidden'}`}>
                <button
                  type="button"
                  onClick={handleQuickToggleTheme}
                  aria-label={isLight ? 'Switch to Black mode' : 'Switch to Light mode'}
                  className="copg-card inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold text-[var(--text-secondary)]"
                >
                  {isLight ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                  <span>{isLight ? 'Black' : 'Light'}</span>
                </button>
              </div>
            )}

            {activeTab === 'home' && (
              <HomeScreen
                devicesCount={state.devices.length}
                packagesCount={state.packages.length}
                hiddenAppsCount={hiddenAppsCount}
                activePatchesCount={activePatchesCount}
                globalHooks={state.globalHooks}
                portalEnv={state.deepModules.portalEnv}
                spoofProfiles={state.spoofProfiles}
                activeProfile={activeProfile}
                gpsSpoofingActive={gpsSpoofingActive}
                showWhatsNewBanner={!state.settings.dismissedUpdateBanner && !state.settings.appliedContentUpdate}
                strings={strings}
                onNavigateTab={(tab, sub) => {
                  setActiveTab(tab);
                  if (sub) setLibrarySubTab(sub);
                }}
                onOpenWhatsNew={() => setActiveSheet('whats-new')}
                onDismissWhatsNew={() => updateSettings({ dismissedUpdateBanner: true })}
                onOpenSetLoc={() => {
                  setSetLocInitialTab('map');
                  setActiveSheet('setloc');
                }}
                onOpenPatches={() => setActiveSheet('install-patches')}
                onCreateProfile={() => {
                  setEditingProfile(null);
                  setActiveSheet('profile-wizard');
                }}
                onEditProfile={(prof) => {
                  setEditingProfile(prof);
                  setActiveSheet('profile-wizard');
                }}
                onToggleProfile={handleToggleProfile}
                onDeleteProfile={handleDeleteProfile}
                onToggleEnv={handleToggleEnv}
                onToggleGpsSpoofing={handleToggleGpsSpoofing}
              />
            )}

            {activeTab === 'camera' && (
              <CameraScreen
                camera={state.virtualCamera}
                packages={state.packages}
                onUpdateCamera={updateCamera}
                onOpenColor={() => setActiveSheet('camera-color')}
                onOpenEffects={() => setActiveSheet('camera-effects')}
                onOpenSettings={() => setActiveSheet('camera-settings')}
                onOpenExifInjector={() => setActiveSheet('exif-injector')}
                onToast={showToast}
                onLog={(msg) => appendLog(msg, 'info')}
              />
            )}

            {activeTab === 'library' && (
              <LibraryScreen
                activeSubTab={librarySubTab}
                onChangeSubTab={setLibrarySubTab}
                devices={state.devices}
                packages={state.packages}
                strings={strings}
                onOpenBackupSync={() => setActiveSheet('backup-sync')}
                onAddDevice={handleOpenAddDevice}
                onEditDevice={(device) => {
                  setEditingDevice({ entry: device, isNew: false });
                  setActiveSheet('edit-device');
                }}
                onDeleteDevice={handleDeleteDevice}
                onShareDevice={handleShareDevice}
                onAddPackage={handleOpenAddPackage}
                onEditPackage={(pkg) => {
                  setEditingPackage({ entry: pkg, isNew: false });
                  setActiveSheet('edit-package');
                }}
                onDeletePackage={handleDeletePackage}
                onLaunchPackage={handleLaunchPackage}
              />
            )}

            {activeTab === 'device' && (
              <DeviceScreen
                hooks={state.globalHooks}
                deepModules={state.deepModules}
                strings={strings}
                onUpdateHooks={updateHooks}
                onOpenImei={() => setActiveSheet('global-imei')}
                onOpenWifiMac={() => setActiveSheet('wifi-mac')}
                onOpenInstallPatches={() => setActiveSheet('install-patches')}
                onOpenAdvertisingId={() => setActiveSheet('advertising-id')}
                onOpenAudioInfo={() => setActiveSheet('audio-info')}
                onOpenSetLoc={(tab = 'map') => {
                  setSetLocInitialTab(tab);
                  setActiveSheet('setloc');
                }}
                onOpenIntegrity={(tab = 'hub') => {
                  setIntegrityTab(tab);
                  setActiveSheet('specter');
                }}
                onOpenDeepModule={(moduleKey) => {
                  if (moduleKey === 'network') {
                    setNetworkInitialTab('vpnhide');
                  }
                  setActiveSheet(moduleKey);
                }}
                fakeLocationCount={fakeLocationCount}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsScreen
                settings={state.settings}
                strings={strings}
                onUpdateSettings={updateSettings}
                onOpenModePicker={() => setActiveSheet('mode-picker')}
                onOpenAccentPicker={() => setActiveSheet('accent-picker')}
                onOpenStylePicker={() => setActiveSheet('style-picker')}
                onOpenLanguagePicker={() => setActiveSheet('language-picker')}
                onOpenHookStatus={() => setActiveSheet('hook-status')}
                onOpenIntegrations={() => setActiveSheet('integrations')}
                onOpenConsole={() => setActiveSheet('console')}
                onExportBugReport={handleExportBugReport}
                onExportAndroidStudio={handleExportAndroidStudio}
                onOpenAbout={() => setActiveSheet('about')}
              />
            )}
          </div>
        </main>

        {/* Liquid-Glass Floating Pill Bottom Navigation Bar */}
        <nav
          aria-label="Bottom navigation"
          className={`liquid-glass-nav z-40 rounded-full p-1.5 ${
            phonePreview
              ? 'sticky bottom-3 mx-3 mb-3'
              : 'fixed bottom-3 left-3 right-3 mx-auto max-w-[430px] lg:hidden'
          }`}
        >
          <div className="grid grid-cols-5 items-center gap-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex min-h-[50px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-0.5 transition-all duration-200 ${
                    active ? 'liquid-glass-pill-active' : 'hover:bg-white/10'
                  }`}
                  style={{ color: active ? 'var(--accent)' : 'var(--text-secondary)' }}
                >
                  <Icon className="h-[19px] w-[19px]" />
                  <span className={`max-w-full truncate text-[10px] leading-tight ${active ? 'font-bold' : 'font-medium'}`}>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Modals & Bottom Sheets */}
      <EditPackageSheet
        open={activeSheet === 'edit-package'}
        initialPackage={editingPackage?.entry ?? null}
        isNew={editingPackage?.isNew ?? false}
        devices={state.devices}
        proxyNodes={state.deepModules.proxyEngine.nodes}
        isolatedProfiles={state.deepModules.hmaPrivacy.profiles}
        onClose={() => setActiveSheet(null)}
        onSave={handleSavePackage}
        onOpenSetLoc={() => setActiveSheet('setloc')}
      />

      <EditDeviceSheet
        open={activeSheet === 'edit-device'}
        initialDevice={editingDevice?.entry ?? null}
        isNew={editingDevice?.isNew ?? false}
        onClose={() => setActiveSheet(null)}
        onSave={handleSaveDevice}
      />

      <InstallPatchesSheet
        open={activeSheet === 'install-patches'}
        onClose={() => setActiveSheet(null)}
        hooks={state.globalHooks}
        onTogglePatch={handleTogglePatch}
        onEnableSystemServer={() => updateHooks({ systemServerSpoofs: true }, 'System-Server Spoofs enabled')}
      />

      <GlobalImeiSheet
        open={activeSheet === 'global-imei'}
        onClose={() => setActiveSheet(null)}
        hooks={state.globalHooks}
        onUpdate={(patch, msg) => {
          updateHooks(patch, msg);
          showToast(msg);
        }}
      />

      <WifiMacSheet
        open={activeSheet === 'wifi-mac'}
        onClose={() => setActiveSheet(null)}
        hooks={state.globalHooks}
        onUpdate={(patch, msg) => {
          updateHooks(patch, msg);
          showToast(msg);
        }}
      />

      <AdvertisingIdSheet
        open={activeSheet === 'advertising-id'}
        onClose={() => setActiveSheet(null)}
        hooks={state.globalHooks}
        onUpdate={(patch, msg) => {
          updateHooks(patch, msg);
          showToast(msg);
        }}
        onToast={showToast}
      />

      <AudioInfoSheet open={activeSheet === 'audio-info'} onClose={() => setActiveSheet(null)} />

      <IntegrationsSheet
        open={activeSheet === 'integrations'}
        onClose={() => setActiveSheet(null)}
        integrations={state.integrations}
        onCheckUpdate={handleCheckIntegration}
      />

      <ConsoleSheet
        open={activeSheet === 'console'}
        onClose={() => setActiveSheet(null)}
        logs={state.logs}
        onRunCommand={handleRunCommand}
        onClearLogs={() => setState((prev) => ({ ...prev, logs: [] }))}
        onSaveLogs={handleDownloadDiagnosticZip}
        onToast={showToast}
      />

      <BugReportSheet
        open={activeSheet === 'bug-report'}
        onClose={() => setActiveSheet(null)}
        files={bundlePreview}
        isExporting={isExportingZip}
        onDownloadZip={handleDownloadDiagnosticZip}
      />

      <BackupSyncSheet
        open={activeSheet === 'backup-sync'}
        onClose={() => setActiveSheet(null)}
        lastSyncAt={state.settings.lastSyncAt}
        onSyncGitHub={() => {
          updateSettings({ lastSyncAt: `Today, ${nowTimeLabel().slice(0, 5)}` }, 'Synced catalog from GitHub');
          showToast('Synced latest config from GitHub');
        }}
        onRefreshIcons={() => {
          appendLog('Refreshed 78 package icons', 'info');
          showToast('App icons refreshed');
        }}
        onExportBackup={() => {
          downloadTextFile(
            'copg-backup.json',
            JSON.stringify(
              {
                devices: state.devices,
                packages: state.packages,
                globalHooks: state.globalHooks,
                settings: state.settings,
              },
              null,
              2
            )
          );
          showToast('Exported copg-backup.json');
        }}
        onImportBackup={handleImportBackup}
      />

      <HookStatusSheet
        open={activeSheet === 'hook-status'}
        onClose={() => setActiveSheet(null)}
        packages={state.packages}
        deviceNameById={deviceNameById}
      />

      <ModePickerSheet
        open={activeSheet === 'mode-picker'}
        onClose={() => setActiveSheet(null)}
        value={state.settings.themeMode}
        onSelect={(mode) => {
          updateSettings({ themeMode: mode }, `Mode -> ${mode}`);
          showToast(`Mode: ${mode === 'black' ? 'Black (OLED)' : mode}`);
        }}
      />

      <AccentPickerSheet
        open={activeSheet === 'accent-picker'}
        onClose={() => setActiveSheet(null)}
        value={state.settings.accent}
        onSelect={(accent) => {
          updateSettings({ accent }, `Accent -> ${accent}`);
          showToast(`Accent set to ${accent}`);
        }}
      />

      <StylePickerSheet
        open={activeSheet === 'style-picker'}
        onClose={() => setActiveSheet(null)}
        value={state.settings.style}
        onSelect={(style) => {
          updateSettings({ style }, `Style -> ${style}`);
          showToast(`Style set to ${style}`);
        }}
      />

      <LanguagePickerSheet
        open={activeSheet === 'language-picker'}
        onClose={() => setActiveSheet(null)}
        value={state.settings.language}
        onSelect={(language) => {
          updateSettings({ language }, `Language -> ${language}`);
          showToast('Language updated');
        }}
      />

      <WhatsNewSheet
        open={activeSheet === 'whats-new'}
        onClose={() => setActiveSheet(null)}
        onApply={handleApplyContentUpdate}
      />

      <AboutSheet
        open={activeSheet === 'about'}
        onClose={() => setActiveSheet(null)}
        onResetDemoData={() => {
          setState(getDefaultState());
          setActiveSheet(null);
          showToast('Reset all data to defaults');
        }}
      />

      <SetLocMapSheet
        open={activeSheet === 'setloc'}
        initialTab={setLocInitialTab}
        onClose={() => setActiveSheet(null)}
        routes={state.savedRoutes}
        savedPins={state.savedPins}
        packages={state.packages}
        portalEnv={state.deepModules.portalEnv}
        activeProfile={activeProfile}
        gpsSpoofingActive={gpsSpoofingActive}
        isDarkTheme={!isLight}
        onUpdatePortalEnv={(patch, msg) => {
          updateDeepModule('portalEnv', patch, msg);
          if (msg) showToast(msg);
        }}
        onToggleGpsSpoofing={handleToggleGpsSpoofing}
        onAddSavedPin={handleAddSavedPin}
        onDeleteSavedPin={handleDeleteSavedPin}
        onApplyLocation={handleApplyLocation}
      />

      <ProfileWizardSheet
        open={activeSheet === 'profile-wizard'}
        initialProfile={editingProfile}
        devices={state.devices}
        packages={state.packages}
        onClose={() => setActiveSheet(null)}
        onSave={handleSaveProfile}
      />

      <CameraColorSheet
        open={activeSheet === 'camera-color'}
        onClose={() => setActiveSheet(null)}
        color={state.virtualCamera.color}
        effects={state.virtualCamera.effects}
        activeSlot={
          state.virtualCamera.slots.find((s) => s.id === state.virtualCamera.activeSlotId) ??
          state.virtualCamera.slots[0]
        }
        onChange={(patch) =>
          updateCamera((prev) => ({
            ...prev,
            color: { ...prev.color, ...patch },
          }))
        }
      />

      <CameraEffectsSheet
        open={activeSheet === 'camera-effects'}
        onClose={() => setActiveSheet(null)}
        color={state.virtualCamera.color}
        effects={state.virtualCamera.effects}
        activeSlot={
          state.virtualCamera.slots.find((s) => s.id === state.virtualCamera.activeSlotId) ??
          state.virtualCamera.slots[0]
        }
        onChange={(patch) =>
          updateCamera((prev) => ({
            ...prev,
            effects: { ...prev.effects, ...patch },
          }))
        }
      />

      <CameraSettingsSheet
        open={activeSheet === 'camera-settings'}
        onClose={() => setActiveSheet(null)}
        settings={state.virtualCamera.settings}
        onChange={(patch) =>
          updateCamera((prev) => ({
            ...prev,
            settings: { ...prev.settings, ...patch },
          }))
        }
      />

      {/* Deep Modules from the 13 Integrated Repositories */}
      <GyroSensorSheet
        open={activeSheet === 'gyro'}
        onClose={() => setActiveSheet(null)}
        config={state.deepModules.gyroSensor}
        onChange={(patch, msg) => {
          updateDeepModule('gyroSensor', patch, msg);
          if (msg) showToast(msg);
        }}
      />

      <EmulatorStealthSheet
        open={activeSheet === 'emulator'}
        onClose={() => setActiveSheet(null)}
        config={state.deepModules.emulatorStealth}
        onChange={(patch, msg) => {
          updateDeepModule('emulatorStealth', patch, msg);
          if (msg) showToast(msg);
        }}
      />

      <IntegrityKeyboxSheet
        open={activeSheet === 'specter'}
        initialTab={integrityTab}
        onClose={() => setActiveSheet(null)}
        config={state.deepModules.specter}
        globalHooks={state.globalHooks}
        vpnHideEnabled={state.deepModules.vpnHide.enabled}
        packages={state.packages}
        onChange={(patch, msg) => {
          updateDeepModule('specter', patch, msg);
          if (msg) showToast(msg);
        }}
        onEnableSystemServer={() =>
          updateHooks({ systemServerSpoofs: true }, 'System-Server Spoofs enabled')
        }
        onToast={showToast}
      />

      <NetworkStealthSheet
        open={activeSheet === 'network'}
        initialTab={networkInitialTab}
        onClose={() => setActiveSheet(null)}
        vpnHide={state.deepModules.vpnHide}
        proxyEngine={state.deepModules.proxyEngine}
        onUpdateVpnHide={(patch, msg) => {
          updateDeepModule('vpnHide', patch, msg);
          if (msg) showToast(msg);
        }}
        onUpdateProxyEngine={(patch, msg) => {
          updateDeepModule('proxyEngine', patch, msg);
          if (msg) showToast(msg);
        }}
      />

      <HmaPrivacySheet
        open={activeSheet === 'hma'}
        onClose={() => setActiveSheet(null)}
        config={state.deepModules.hmaPrivacy}
        devices={state.devices}
        onChange={(patch, msg) => {
          updateDeepModule('hmaPrivacy', patch, msg);
          if (msg) showToast(msg);
        }}
      />

      <ImageExifInjectorSheet
        open={activeSheet === 'exif-injector'}
        onClose={() => setActiveSheet(null)}
        activeProfile={activeProfile}
        sharedFiles={state.virtualCamera.sharedFiles}
        activeSlotMediaUrl={
          (state.virtualCamera.slots.find((s) => s.id === state.virtualCamera.activeSlotId) ??
            state.virtualCamera.slots[0])?.mediaUrl
        }
        activeSlotMediaType={
          (state.virtualCamera.slots.find((s) => s.id === state.virtualCamera.activeSlotId) ??
            state.virtualCamera.slots[0])?.mediaType
        }
        activeSlotMediaName={
          (state.virtualCamera.slots.find((s) => s.id === state.virtualCamera.activeSlotId) ??
            state.virtualCamera.slots[0])?.mediaName
        }
        cameraColor={state.virtualCamera.color}
        cameraEffects={state.virtualCamera.effects}
        isDarkTheme={!isLight}
        onSaveToCameraLibrary={(file) => {
          updateCamera((prev) => ({
            ...prev,
            sharedFiles: [file, ...prev.sharedFiles].slice(0, 20),
            slots: prev.slots.map((s) =>
              s.id === prev.activeSlotId
                ? {
                    ...s,
                    sourceType: 'file',
                    mediaFileId: file.id,
                    mediaName: file.name,
                    mediaType: 'image',
                    mediaUrl: file.url,
                    mediaWidth: file.width,
                    mediaHeight: file.height,
                    mediaSizeBytes: file.sizeBytes,
                    mediaDurationSec: 0,
                  }
                : s
            ),
          }));
          showToast(`Injected ${file.name} with EXIF/GPS into active camera slot`);
        }}
        onLog={(msg) => appendLog(msg, 'info')}
      />

      <FloatingCameraOverlay
        camera={state.virtualCamera}
        onUpdateCamera={updateCamera}
        onOpenFrameSettings={() => setActiveSheet('camera-effects')}
        onGoToCameraTab={() => {
          setActiveTab('camera');
          updateCamera((prev) => ({ ...prev, floatingMinimized: true }));
        }}
      />

      <OfflineIndicator />
      <ToastBanner message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
