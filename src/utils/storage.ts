import {
  INITIAL_DEEP_MODULES,
  INITIAL_DEVICES,
  INITIAL_GLOBAL_HOOKS,
  INITIAL_INTEGRATIONS,
  INITIAL_LOGS,
  INITIAL_PACKAGES,
  INITIAL_SAVED_PINS,
  INITIAL_SAVED_ROUTES,
  INITIAL_SETTINGS,
  INITIAL_SPOOF_PROFILES,
  INITIAL_VIRTUAL_CAMERA,
  createDefaultSpoof,
} from '../data/presets';
import type { CopgPersistedState, DeepModulesState, VirtualCameraState } from '../types/copg';
import { resolveValidAppliedPackageIds, syncActiveProfileAcrossState } from './profileSync';

const STORAGE_KEY = 'maxcam_unified_state_v3';

export function getDefaultState(): CopgPersistedState {
  const defaultProfile = INITIAL_SPOOF_PROFILES[0] ?? null;
  const base: CopgPersistedState = {
    devices: INITIAL_DEVICES,
    packages: INITIAL_PACKAGES,
    globalHooks: INITIAL_GLOBAL_HOOKS,
    deepModules: INITIAL_DEEP_MODULES,
    integrations: INITIAL_INTEGRATIONS,
    settings: INITIAL_SETTINGS,
    logs: INITIAL_LOGS,
    savedRoutes: INITIAL_SAVED_ROUTES,
    savedPins: INITIAL_SAVED_PINS,
    virtualCamera: INITIAL_VIRTUAL_CAMERA,
    spoofProfiles: INITIAL_SPOOF_PROFILES,
    activeProfileId: defaultProfile?.id ?? null,
  };
  return defaultProfile ? syncActiveProfileAcrossState(base, defaultProfile) : base;
}

function mergeDeepModules(raw?: Partial<DeepModulesState>): DeepModulesState {
  const f = INITIAL_DEEP_MODULES;
  if (!raw || typeof raw !== 'object') return f;
  return {
    gyroSensor: {
      ...f.gyroSensor,
      ...raw.gyroSensor,
      emulatedSensors: { ...f.gyroSensor.emulatedSensors, ...raw.gyroSensor?.emulatedSensors },
    },
    emulatorStealth: {
      ...f.emulatorStealth,
      ...raw.emulatorStealth,
      vectors: { ...f.emulatorStealth.vectors, ...raw.emulatorStealth?.vectors },
    },
    specter: {
      ...f.specter,
      ...raw.specter,
      strippedRomPrefixes: Array.isArray(raw.specter?.strippedRomPrefixes)
        ? raw.specter.strippedRomPrefixes
        : f.specter.strippedRomPrefixes,
      keyboxRecords: Array.isArray(raw.specter?.keyboxRecords) && raw.specter.keyboxRecords.length > 0
        ? raw.specter.keyboxRecords
        : f.specter.keyboxRecords,
      targetAppModes:
        raw.specter?.targetAppModes && typeof raw.specter.targetAppModes === 'object'
          ? { ...f.specter.targetAppModes, ...raw.specter.targetAppModes }
          : f.specter.targetAppModes,
      targetAppEnabled:
        raw.specter?.targetAppEnabled && typeof raw.specter.targetAppEnabled === 'object'
          ? { ...f.specter.targetAppEnabled, ...raw.specter.targetAppEnabled }
          : f.specter.targetAppEnabled,
      pif: {
        ...f.specter.pif,
        ...(raw.specter?.pif ?? {}),
        logs: Array.isArray(raw.specter?.pif?.logs) ? raw.specter.pif.logs : f.specter.pif.logs,
      },
    },
    vpnHide: {
      ...f.vpnHide,
      ...raw.vpnHide,
      portRules: Array.isArray(raw.vpnHide?.portRules) ? raw.vpnHide.portRules : f.vpnHide.portRules,
    },
    proxyEngine: {
      ...f.proxyEngine,
      ...raw.proxyEngine,
      nodes: Array.isArray(raw.proxyEngine?.nodes) && raw.proxyEngine.nodes.length > 0
        ? raw.proxyEngine.nodes
        : f.proxyEngine.nodes,
      rules: Array.isArray(raw.proxyEngine?.rules) ? raw.proxyEngine.rules : f.proxyEngine.rules,
    },
    hmaPrivacy: {
      ...f.hmaPrivacy,
      ...raw.hmaPrivacy,
      profiles: Array.isArray(raw.hmaPrivacy?.profiles) && raw.hmaPrivacy.profiles.length > 0
        ? raw.hmaPrivacy.profiles
        : f.hmaPrivacy.profiles,
    },
    portalEnv: {
      ...f.portalEnv,
      ...raw.portalEnv,
      constellations: { ...f.portalEnv.constellations, ...raw.portalEnv?.constellations },
      fakeWifiAps: Array.isArray(raw.portalEnv?.fakeWifiAps)
        ? raw.portalEnv.fakeWifiAps
        : f.portalEnv.fakeWifiAps,
    },
  };
}

function mergeVirtualCamera(raw?: Partial<VirtualCameraState>): VirtualCameraState {
  const f = INITIAL_VIRTUAL_CAMERA;
  if (!raw || typeof raw !== 'object') return f;
  return {
    ...f,
    ...raw,
    slots: Array.isArray(raw.slots) && raw.slots.length > 0 ? raw.slots : f.slots,
    sharedFiles: Array.isArray(raw.sharedFiles) ? raw.sharedFiles : f.sharedFiles,
    color: { ...f.color, ...raw.color },
    effects: { ...f.effects, ...raw.effects },
    settings: { ...f.settings, ...raw.settings },
  };
}

export function loadState(): CopgPersistedState {
  const fallback = getDefaultState();
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem('copg_unified_state_v2') ??
      window.localStorage.getItem('copg_unified_state_v1');
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CopgPersistedState>;
    const normalizedPackages = Array.isArray(parsed.packages)
      ? parsed.packages.map((p) => ({
          ...p,
          spoof: createDefaultSpoof(p.spoof),
        }))
      : fallback.packages;
    const rawProfiles =
      Array.isArray(parsed.spoofProfiles) && parsed.spoofProfiles.length > 0
        ? parsed.spoofProfiles
        : fallback.spoofProfiles;

    const mergedDevices =
      Array.isArray(parsed.devices) && parsed.devices.length > 0
        ? [
            ...parsed.devices,
            ...fallback.devices.filter((fd) => !parsed.devices!.some((pd) => pd.id === fd.id)),
          ]
        : fallback.devices;

    const hydrated: CopgPersistedState = {
      devices: mergedDevices,
      packages: normalizedPackages,
      globalHooks: parsed.globalHooks
        ? {
            ...fallback.globalHooks,
            ...parsed.globalHooks,
            installPatches: Array.isArray(parsed.globalHooks.installPatches)
              ? parsed.globalHooks.installPatches
              : fallback.globalHooks.installPatches,
          }
        : fallback.globalHooks,
      deepModules: mergeDeepModules(parsed.deepModules),
      integrations:
        Array.isArray(parsed.integrations) && parsed.integrations.length > 0
          ? parsed.integrations
          : fallback.integrations,
      settings: parsed.settings
        ? {
            themeMode: parsed.settings.themeMode ?? fallback.settings.themeMode,
            accent: parsed.settings.accent ?? fallback.settings.accent,
            style: parsed.settings.style ?? fallback.settings.style,
            language: parsed.settings.language ?? fallback.settings.language,
            fullscreen: parsed.settings.fullscreen ?? fallback.settings.fullscreen,
            debugLogs: parsed.settings.debugLogs ?? fallback.settings.debugLogs,
            dismissedUpdateBanner: parsed.settings.dismissedUpdateBanner ?? fallback.settings.dismissedUpdateBanner,
            appliedContentUpdate: parsed.settings.appliedContentUpdate ?? fallback.settings.appliedContentUpdate,
            lastSyncAt: parsed.settings.lastSyncAt ?? fallback.settings.lastSyncAt,
            phonePreviewMode: parsed.settings.phonePreviewMode ?? fallback.settings.phonePreviewMode,
          }
        : fallback.settings,
      logs: Array.isArray(parsed.logs) && parsed.logs.length > 0 ? parsed.logs : fallback.logs,
      savedRoutes:
        Array.isArray(parsed.savedRoutes) && parsed.savedRoutes.length > 0
          ? parsed.savedRoutes
          : fallback.savedRoutes,
      savedPins:
        Array.isArray(parsed.savedPins) && parsed.savedPins.length > 0
          ? parsed.savedPins
          : fallback.savedPins,
      virtualCamera: mergeVirtualCamera(parsed.virtualCamera),
      spoofProfiles: rawProfiles.map((prof) => {
        const upgraded =
          (prof.id === 'prof-pixel10-de' || prof.id === 'prof-pixel10-us') &&
          prof.deviceProfileId === 'pixel-9-pro-xl' &&
          prof.deviceName.includes('Pixel 10 Pro XL')
            ? { ...prof, deviceProfileId: 'pixel-10-pro-xl' }
            : prof;
        return {
          ...upgraded,
          appliedPackageIds: resolveValidAppliedPackageIds(upgraded, normalizedPackages),
        };
      }),
      activeProfileId:
        typeof parsed.activeProfileId === 'string' || parsed.activeProfileId === null
          ? parsed.activeProfileId
          : fallback.activeProfileId,
    };
    const activeProf = hydrated.activeProfileId
      ? hydrated.spoofProfiles.find((p) => p.id === hydrated.activeProfileId)
      : null;
    return activeProf ? syncActiveProfileAcrossState(hydrated, activeProf) : hydrated;
  } catch {
    return fallback;
  }
}

export function saveState(state: CopgPersistedState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function downloadTextFile(filename: string, content: string, mime = 'application/json'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
