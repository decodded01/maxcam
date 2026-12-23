export type TabId = 'home' | 'camera' | 'library' | 'device' | 'settings';
export type LibraryTab = 'devices' | 'packages';
export type ThemeMode = 'light' | 'black' | 'dark' | 'system';
export type AccentId = 'indigo' | 'blue' | 'violet' | 'emerald' | 'rose' | 'amber' | 'cyan' | 'slate';
export type CardStyle = 'paper' | 'glass' | 'outlined' | 'minimal';
export type LanguageId = 'en' | 'id' | 'es' | 'zh' | 'ru' | 'ar';
export type GpuSpoofMode = 'stealth' | 'full';
export type HideMode = 'whitelist' | 'blacklist';
export type BatteryHealth = 'good' | 'overheat' | 'dead' | 'over_voltage' | 'unspecified_failure' | 'cold';
export type BatteryStatus = 'charging' | 'discharging' | 'full' | 'not_charging';
export type BatteryPlugged = 'none' | 'ac' | 'usb' | 'wireless';
export type CoordSystem = 'WGS84' | 'GCJ02' | 'BD09';
export type PackageFilter =
  | 'default'
  | 'all'
  | 'installed'
  | 'blocked'
  | 'cpu'
  | 'gpu'
  | 'battery'
  | 'hidden'
  | 'location'
  | 'proxy'
  | 'sensor';

export interface DeviceProfile {
  id: string;
  name: string;
  brand: string;
  model: string;
  manufacturer: string;
  device: string;
  board: string;
  hardware: string;
  fingerprint: string;
  buildId: string;
  androidVersion: string;
  sdk: number;
  securityPatch: string;
  cpu: string;
  gpu: string;
  maxFps: number;
  dpi?: number;
  isSystem?: boolean;
  isRandom?: boolean;
  isCustom?: boolean;
  note?: string;
}

export interface CustomProp {
  key: string;
  value: string;
}

export interface PackageSpoofConfig {
  randomizeIdsEachLaunch: boolean;
  // Identifiers
  androidIdEnabled: boolean;
  androidId: string;
  imeiEnabled: boolean;
  imei: string;
  serialEnabled: boolean;
  serial: string;
  advertisingIdEnabled: boolean;
  advertisingId: string;
  gsfIdEnabled: boolean;
  gsfId: string;
  mediaDrmEnabled: boolean;
  // Hardware
  cpuSpoof: boolean;
  cpuModel: string;
  blockCpu: boolean;
  gpuSpoof: boolean;
  gpuMode: GpuSpoofMode;
  gpuModel: string;
  sensorSpoof: boolean;
  gyroOffsetEnabled: boolean;
  gyroX: number;
  gyroY: number;
  gyroZ: number;
  cameraSpoof: boolean;
  touchscreenSpoof: boolean;
  fakeUptime: boolean;
  uptimeMinutes: number;
  spoofRefreshRate: boolean;
  refreshRate: number;
  spoofDpi: boolean;
  dpi: number;
  // Battery (per-app device settings)
  batterySpoof: boolean;
  batteryLevel: number;
  batteryTemperature: number;
  batteryHealth: BatteryHealth;
  batteryStatus: BatteryStatus;
  batteryPlugged: BatteryPlugged;
  // SIM & Carrier + Base Station (Portal / Guise)
  simSpoof: boolean;
  carrierName: string;
  mccMnc: string;
  countryIso: string;
  phoneNumber: string;
  imsi: string;
  iccid: string;
  simState: 'ready' | 'absent' | 'unknown';
  cellSpoof: boolean;
  cellLac: number;
  cellCid: number;
  cellRssiDbm: number;
  cellRadioType: 'NR' | 'LTE' | 'WCDMA' | 'GSM';
  // Network & VPN Hide Next & Proxy Assignment
  wifiSpoof: boolean;
  wifiSsid: string;
  wifiMac: string;
  bluetoothMac: string;
  networkType: string;
  hideVpn: boolean;
  vpnHideLayer: 'java' | 'kmod' | 'kpm' | 'both';
  hideLocalProxyPorts: boolean;
  blockedPorts: string;
  maskWifiScans: boolean;
  maskLanScans: boolean;
  assignedProxyNodeId: string;
  // Location (integrated SetLoc / AnyDoor / Portal)
  fakeLocation: boolean;
  latitude: number;
  longitude: number;
  altitude: number;
  accuracy: number;
  locationLabel: string;
  coordSystem: CoordSystem;
  stripMockFlag: boolean;
  driftRadiusMeters: number;
  blockLocationLeaks: boolean;
  gnssSatellites: number;
  // System & Props + Specter
  customPropsEnabled: boolean;
  customProps: CustomProp[];
  spoofTimezone: boolean;
  timezone: string;
  spoofLocale: boolean;
  locale: string;
  spoofSecurityPatch: boolean;
  securityPatch: string;
  cleanRomProps: boolean;
  teeSimulator: boolean;
  verifiedBootGreen: boolean;
  // Web & App
  webviewUaEnabled: boolean;
  webviewUa: string;
  fakeInstallSource: boolean;
  fakeSystemAppsToo: boolean;
  excludeFromPlayStore: boolean;
  allowScreenshots: boolean;
  bypassSignatureChecks: boolean;
  restrictZygotePermissions: number;
  blockIsolatedProcesses: boolean;
  excludeFromDataIsolation: boolean;
  // Tweaks
  fpsUnlock: number;
  disableThermalThrottle: boolean;
  graphicsApi: 'default' | 'vulkan' | 'opengl';
  highTouchSampling: boolean;
  disableResolutionScale: boolean;
  gameModeBoost: boolean;
  // Privacy & Hide (HMA / HideMyAndroid / HideMyEmulator / Specter)
  hideOtherApps: boolean;
  hideMode: HideMode;
  systemAppsStayVisible: boolean;
  appListCount: number;
  detectedAppPresets: number;
  hideFolders: boolean;
  hideAllRootFiles: boolean;
  hideAllPublicRootFiles: boolean;
  rootExemptionsCount: number;
  publicRootExemptionsCount: number;
  hideModulePathKernel: boolean;
  hiddenPaths: string[];
  hideDeveloperOptions: boolean;
  hideAccessibilityServices: boolean;
  blockAccessibility: boolean;
  hideKeyboard: boolean;
  shownKeyboard: string;
  hideDevicePolicy: boolean;
  invertLaunchProtection: boolean;
  hideEmulatorTraces: boolean;
  emulatorPreset: string;
  hideXposedFramework: boolean;
  hideContacts: boolean;
  hideCallLogs: boolean;
  hideCalendar: boolean;
  hideSms: boolean;
  clipboardProtect: boolean;
  isolatedProfileId: string;
}

export interface PackageEntry {
  id: string;
  packageName: string;
  displayName: string;
  deviceProfileId: string;
  iconBg: string;
  iconFg?: string;
  iconLabel: string;
  category: 'game' | 'finance' | 'system' | 'utility' | 'detector' | 'social' | 'media';
  installed: boolean;
  blocked: boolean;
  enabled: boolean;
  spoof: PackageSpoofConfig;
}

export interface InstallPatch {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
}

export interface GlobalHooksState {
  systemServerSpoofs: boolean;
  globalImeiEnabled: boolean;
  globalImei1: string;
  globalImei2: string;
  wifiMacEnabled: boolean;
  wifiMacRandomPerBoot: boolean;
  wifiMacAddress: string;
  wifiBssidMask: boolean;
  disableFlagSecure: boolean;
  keepOverlayWindows: boolean;
  noStorageRestrict: boolean;
  concurrentMic: boolean;
  recordInternalAudio: boolean;
  advertisingId: string;
  limitAdTracking: boolean;
  installPatches: InstallPatch[];
}

/* ---- Deep Module Configurations from the 13 Repositories ---- */

export interface GyroSensorConfig {
  enabled: boolean;
  hookMode: 'xposed' | 'kernel_uprobe';
  gyroX: number;
  gyroY: number;
  gyroZ: number;
  socketServerEnabled: boolean;
  socketPort: number;
  virtualSensorEnabled: boolean;
  skipExistingHardware: boolean;
  noiseReduction: number;
  emulatedSensors: {
    gyroscope: boolean;
    rotationVector: boolean;
    geomagneticRotationVector: boolean;
    gravity: boolean;
    linearAcceleration: boolean;
  };
}

export interface EmulatorStealthConfig {
  enabled: boolean;
  preset: 'BlueStacks' | 'LDPlayer' | 'NoxPlayer' | 'MuMu Player' | 'MEmu Play' | 'AVD / QEMU';
  vectors: {
    phoneNameModel: boolean;
    emulatorFilesProps: boolean;
    sensorsArray: boolean;
    batteryDischarge: boolean;
    touchscreenKeys: boolean;
    phoneRadioTelephony: boolean;
    cameraSpecs: boolean;
    locationNetworkSync: boolean;
    gpuDisguise: boolean;
    cpuArchitecture: boolean;
    rootHiding: boolean;
    xposedHiding: boolean;
  };
}

export type TargetAppMode = 'auto' | 'leaf' | 'cert' | 'skip';

export interface KeyboxRecord {
  id: string;
  name: string;
  deviceId: string;
  hasRsa: boolean;
  hasEc: boolean;
  rsaCertCount: number;
  ecCertCount: number;
  sha256Preview: string;
  status: 'valid' | 'revoked' | 'warning';
  source: 'upload' | 'aosp' | 'rkp' | 'catalog';
  uploadedAt: string;
}

export interface PifLogEntry {
  id: string;
  time: string;
  level: 'info' | 'ok' | 'warn' | 'err';
  text: string;
}

export interface PifConfig {
  spoofBuild: boolean;
  spoofBuildPlayStore: boolean;
  spoofProps: boolean;
  spoofProvider: boolean;
  spoofSignature: boolean;
  spoofSdkPlayStore: boolean;
  scriptOnlyMode: boolean;
  manufacturer: string;
  brand: string;
  model: string;
  product: string;
  device: string;
  release: string;
  buildId: string;
  incremental: string;
  fingerprint: string;
  securityPatch: string;
  firstApiLevel: number;
  lastFetchedAt: string;
  logs: PifLogEntry[];
}

export interface SpecterConfig {
  enabled: boolean;
  keyboxSource: 'aosp' | 'community_catalog' | 'custom_xml';
  keyboxStatus: 'valid' | 'revoked' | 'checking';
  autoReplaceRevoked: boolean;
  lastRevocationCheck: string;
  romFingerprintClean: boolean;
  strippedRomPrefixes: string[];
  liveSecurityPatch: string;
  offlineFallbackEnabled: boolean;
  teeSimulatorEnabled: boolean;
  widevineL1Spoof: boolean;
  kmInstallKeyboxHook: boolean;
  gmsControlsEnabled: boolean;
  verifiedBootState: 'green' | 'yellow' | 'orange';
  bootloaderLockedSpoof: boolean;
  scopeWatchMode: 'inotify' | 'polling' | 'hybrid';
  autoPruneBlacklist: boolean;
  hmaOssScopeSync: boolean;
  bootHardening: boolean;
  hideRecoveryFolders: boolean;
  // CustomMyKeymint + Integrity Box + PIF v4.10-inject-s + Target Apps
  keyboxRecords: KeyboxRecord[];
  activeKeyboxId: string;
  strongBoxMaskEnabled: boolean;
  rkpLocalSigningEnabled: boolean;
  securityBulletinSyncedAt: string;
  hideSusFilesEnabled: boolean;
  developerModeHidden: boolean;
  targetAppModes: Record<string, TargetAppMode>;
  targetAppEnabled: Record<string, boolean>;
  pif: PifConfig;
}

export interface VpnPortRule {
  id: string;
  port: number;
  protocol: 'TCP' | 'UDP' | 'BOTH';
  label: string;
  enabled: boolean;
}

export interface VpnHideConfig {
  enabled: boolean;
  javaBinderHook: boolean;
  filterNetworkCapabilities: boolean;
  filterNetworkInfo: boolean;
  filterLinkProperties: boolean;
  packageManagerHide: boolean;
  nativeBackend: 'kmod_gki2' | 'kpm_legacy' | 'disabled';
  filterInterfaceDumps: boolean;
  filterProcNetRoutes: boolean;
  rejectSocketBind: boolean;
  sanitizeFwmark: boolean;
  connectivityDiagnostics: boolean;
  portRules: VpnPortRule[];
}

export type ProxyProtocol =
  | 'VLESS-Reality'
  | 'VMess'
  | 'Trojan'
  | 'Hysteria2'
  | 'TUIC'
  | 'Shadowsocks'
  | 'WireGuard'
  | 'SSH'
  | 'NaiveProxy';

export interface ProxyNode {
  id: string;
  name: string;
  protocol: ProxyProtocol;
  server: string;
  port: number;
  region: string;
  latencyMs: number;
}

export interface ProxyRoutingRule {
  id: string;
  matchType: 'domain_suffix' | 'ip_cidr' | 'port' | 'package_name' | 'wifi_ssid';
  pattern: string;
  outbound: 'proxy' | 'direct' | 'block';
  enabled: boolean;
}

export interface ProxyEngineConfig {
  enabled: boolean;
  core: 'xray' | 'sing-box' | 'dual';
  mode: 'root_daemon' | 'vpn_tun';
  hotspotTetheringProxy: boolean;
  dynamicKernelReconnect: boolean;
  dnsProtocol: 'DoH' | 'DoT' | 'DoQ' | 'QUIC' | 'UDP';
  fakeIpEnabled: boolean;
  domesticDns: string;
  remoteDns: string;
  privateDnsLeakBlock: boolean;
  activeNodeId: string;
  nodes: ProxyNode[];
  rules: ProxyRoutingRule[];
}

export interface IsolatedProfile {
  id: string;
  name: string;
  deviceProfileId: string;
  proxyNodeId: string;
  timezone: string;
  keyboardId: string;
  appCount: number;
  nativeLayerEnabled: boolean;
  hideContacts: boolean;
  hideCallLogs: boolean;
  hideCalendar: boolean;
  hideSms: boolean;
  maskWifiScans: boolean;
  maskLanScans: boolean;
}

export interface HmaPrivacyConfig {
  enabled: boolean;
  activeProfileId: string;
  nativeAndJavaProtection: boolean;
  profiles: IsolatedProfile[];
}

export interface FakeWifiAp {
  id: string;
  ssid: string;
  bssid: string;
  rssiDbm: number;
  frequencyMhz: number;
}

export interface PortalEnvConfig {
  enabled: boolean;
  systemServerScope: boolean;
  phoneProcessScope: boolean;
  stripMockProviderFlag: boolean;
  persistentIndoorPush: boolean;
  coordSystem: CoordSystem;
  blockConnectedBssid: boolean;
  blockWifiScans: boolean;
  blockCellLeaks: boolean;
  blockRawGnss: boolean;
  gnssSpoofEnabled: boolean;
  constellations: {
    gps: boolean;
    glonass: boolean;
    galileo: boolean;
    beidou: boolean;
  };
  satelliteCount: number;
  avgSnrDbHz: number;
  cellSpoofEnabled: boolean;
  mcc: number;
  mnc: number;
  lac: number;
  cid: number;
  pci: number;
  signalDbm: number;
  fakeWifiAps: FakeWifiAp[];
  wifiSpoofEnabled?: boolean;
  bluetoothSpoofEnabled?: boolean;
}

export interface DeepModulesState {
  gyroSensor: GyroSensorConfig;
  emulatorStealth: EmulatorStealthConfig;
  specter: SpecterConfig;
  vpnHide: VpnHideConfig;
  proxyEngine: ProxyEngineConfig;
  hmaPrivacy: HmaPrivacyConfig;
  portalEnv: PortalEnvConfig;
}

export interface SavedPin {
  id: string;
  label: string;
  lat: number;
  lng: number;
  address?: string;
}

export interface IntegrationModule {
  id: string;
  name: string;
  version: string;
  role: 'METAMODULE' | 'ZYGISK' | 'ROOT' | 'KERNEL' | 'PROXY' | 'XPOSED';
  description: string;
  status: 'active' | 'update_needed' | 'inactive';
}

export interface AppSettings {
  themeMode: ThemeMode;
  accent: AccentId;
  style: CardStyle;
  language: LanguageId;
  fullscreen: boolean;
  debugLogs: boolean;
  dismissedUpdateBanner: boolean;
  appliedContentUpdate: boolean;
  lastSyncAt: string;
  phonePreviewMode?: boolean;
}

export interface ConsoleLogEntry {
  id: string;
  time: string;
  level: 'info' | 'debug' | 'warn' | 'error' | 'cmd' | 'out';
  message: string;
}

export interface SavedRoute {
  id: string;
  name: string;
  region: string;
  points: { x: number; y: number; lat: number; lng: number; label?: string }[];
  speedKmh: number;
  travelMode?: 'DRIVING' | 'WALKING' | 'BICYCLING';
}

export interface SystemInfo {
  androidVersion: string;
  abi: string;
  zygiskVariant: string;
  rootVersion: string;
  gpu: string;
  kernelVersion: string;
  moduleVersion: string;
  rootManager: string;
}

/* ---- Virtual Camera (MaxCam) ---- */

export type CameraTarget = 'rear' | 'front' | 'both';
export type CameraSourceType = 'file' | 'stream' | 'live';
export type CameraFrameMode = 'fill' | 'crop' | 'fit' | 'stretch';
export type CameraStreamProtocol = 'hls' | 'mjpeg' | 'rtsp' | 'webrtc';
export type CameraInjectionMode = 'cameraserver' | 'camera2_hook';
export type CameraMemoryLaneMode = 'single' | 'dual' | 'multi';
export type CameraLiveInputKind = 'webcam' | 'screen';

export interface CameraColorSettings {
  brightness: number; // 50 - 150 (100 default)
  contrast: number; // 50 - 150 (100 default)
  saturation: number; // 0 - 200 (100 default)
  exposure: number; // -50 - 50 (0 default)
  temperature: number; // -50 - 50 (0 default)
  tint: number; // -50 - 50 (0 default)
  hue: number; // -180 - 180 (0 default)
}

export interface CameraEffectsSettings {
  grain: number; // 0 - 100
  vignette: number; // 0 - 100
  blur: number; // 0 - 10
  motion: number; // 0 - 100
  shake: number; // 0 - 100
  zoom: number; // 50 - 300 (100 default)
  rotate: number; // -180 - 180 (0 default)
  mirror: boolean;
  frameMode: CameraFrameMode;
  panX: number; // -100 - 100
  panY: number; // -100 - 100
  gyroMotionEnabled: boolean;
  gyroSensitivity: number; // 0 - 200 (100 default)
  rawProcessing: boolean;
  fullRawProcessing: boolean;
}

export interface SharedMediaFile {
  id: string;
  name: string;
  mediaType: 'image' | 'video';
  mimeType: string;
  sizeBytes: number;
  width: number;
  height: number;
  durationSec?: number;
  url: string;
  createdAt: string;
}

export interface CameraSlot {
  id: string;
  number: number; // 1..12
  target: CameraTarget;
  sourceType: CameraSourceType;
  mediaFileId: string | null;
  mediaName: string;
  mediaType: 'image' | 'video' | null;
  mediaUrl: string;
  mediaWidth: number;
  mediaHeight: number;
  mediaSizeBytes: number;
  mediaDurationSec: number;
  streamUrl: string;
  streamProtocol: CameraStreamProtocol;
  streamStatus: 'idle' | 'ok' | 'error';
  streamLatencyMs?: number;
}

export interface CameraSettings {
  resolution: '1080x1920' | '720x1280' | '2160x3840' | '1080x1080';
  fps: 24 | 30 | 60;
  codec: 'H.264' | 'HEVC' | 'VP9';
  orientationLock: 'auto' | 'portrait' | 'landscape';
  autoStart: boolean;
  matchDeviceExif: boolean;
  audioMode: 'mute' | 'source' | 'passthrough';
  floatingOpacity: number; // 15 - 100
  repeatVideo: boolean;
  // ReCam engine options
  injectionMode: CameraInjectionMode;
  sharedMemoryLanes: CameraMemoryLaneMode;
  c2dUbwcConvert: boolean;
  preserveTimestamps: boolean;
  cleanRestoreOnStop: boolean;
  liveInputKind: CameraLiveInputKind;
  // Real-Time Capture Session Injector (frame loop + custom FPS/PTS)
  customFps: number;
  timestampMode: 'realtime' | 'preserved' | 'custom';
  customTimestampIso: string;
  loopStaticMotion: boolean;
  targetSessionPkg: string;
}

export interface VirtualCameraState {
  substitutionActive: boolean;
  floatingMenuOpen: boolean;
  floatingMinimized: boolean;
  activeSlotId: string;
  slots: CameraSlot[];
  sharedFiles: SharedMediaFile[];
  color: CameraColorSettings;
  effects: CameraEffectsSettings;
  settings: CameraSettings;
}

/* ---- Spoof Profiles (Current profile hero + 3-step Wizard) ---- */

export interface SimTemplate {
  carrierName: string;
  mccMnc: string;
}

export interface RegionalPreset {
  iso: string;
  country: string;
  flag: string;
  locale: string;
  timeZone: string;
  utcOffset: string;
  simTemplates: SimTemplate[];
}

export interface SpoofProfileIdentity {
  imei1: string;
  imei2: string;
  androidId: string;
  gsfId: string;
  serial: string;
  advertisingId: string;
  wifiMac: string;
  bluetoothMac: string;
  wifiSsid: string;
  imsi: string;
  iccid: string;
  phoneNumber: string;
  mcc: number;
  mnc: number;
  cellLac: number;
  cellCid: number;
  latitude: number;
  longitude: number;
  altitude: number;
  locationLabel: string;
}

export interface SpoofProfile {
  id: string;
  name: string;
  deviceProfileId: string;
  deviceName: string;
  brand: string;
  codename: string;
  processor: string;
  androidVersion: string;
  sdk: number;
  countryCode: string;
  countryName: string;
  countryFlag: string;
  language: string;
  timeZone: string;
  carrierName: string;
  mccMnc: string;
  securityPatch: string;
  displayResolution: string;
  displayPpi: number;
  displayRefreshHz: number;
  idFieldsCount: number;
  keepOriginalGsfId: boolean;
  appliedPackageIds: string[];
  gpsPointSet: boolean;
  identity?: SpoofProfileIdentity;
  isExperimental?: boolean;
  createdAt: string;
}

export interface CopgPersistedState {
  devices: DeviceProfile[];
  packages: PackageEntry[];
  globalHooks: GlobalHooksState;
  deepModules: DeepModulesState;
  integrations: IntegrationModule[];
  settings: AppSettings;
  logs: ConsoleLogEntry[];
  savedRoutes: SavedRoute[];
  savedPins: SavedPin[];
  virtualCamera: VirtualCameraState;
  spoofProfiles: SpoofProfile[];
  activeProfileId: string | null;
}
