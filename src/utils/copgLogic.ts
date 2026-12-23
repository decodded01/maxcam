import type {
  CopgPersistedState,
  DeepModulesState,
  DeviceProfile,
  GlobalHooksState,
  InstallPatch,
  PackageEntry,
  PackageFilter,
  PackageSpoofConfig,
} from '../types/copg';

export type SpoofCategoryKey =
  | 'identifiers'
  | 'hardware'
  | 'sim'
  | 'network'
  | 'location'
  | 'system'
  | 'webapp'
  | 'tweaks'
  | 'privacy';

export function countCategorySpoofs(spoof: PackageSpoofConfig, category: SpoofCategoryKey): number {
  switch (category) {
    case 'identifiers':
      return [
        spoof.androidIdEnabled,
        spoof.imeiEnabled,
        spoof.serialEnabled,
        spoof.advertisingIdEnabled,
        spoof.gsfIdEnabled,
        spoof.mediaDrmEnabled,
      ].filter(Boolean).length;
    case 'hardware':
      return [
        spoof.cpuSpoof,
        spoof.blockCpu,
        spoof.gpuSpoof,
        spoof.sensorSpoof,
        spoof.gyroOffsetEnabled,
        spoof.cameraSpoof,
        spoof.touchscreenSpoof,
        spoof.fakeUptime,
        spoof.spoofRefreshRate,
        spoof.spoofDpi,
        spoof.batterySpoof,
      ].filter(Boolean).length;
    case 'sim':
      return [spoof.simSpoof, spoof.cellSpoof].filter(Boolean).length;
    case 'network':
      return [
        spoof.wifiSpoof,
        spoof.hideVpn,
        spoof.hideLocalProxyPorts,
        spoof.maskWifiScans,
        spoof.maskLanScans,
        Boolean(spoof.assignedProxyNodeId),
      ].filter(Boolean).length;
    case 'location':
      return spoof.fakeLocation ? 1 : 0;
    case 'system':
      return [
        spoof.customPropsEnabled,
        spoof.spoofTimezone,
        spoof.spoofLocale,
        spoof.spoofSecurityPatch,
        spoof.cleanRomProps,
        spoof.teeSimulator,
      ].filter(Boolean).length;
    case 'webapp':
      return [
        spoof.webviewUaEnabled,
        spoof.fakeInstallSource,
        spoof.fakeSystemAppsToo,
        spoof.excludeFromPlayStore,
        spoof.allowScreenshots,
        spoof.bypassSignatureChecks,
        spoof.blockIsolatedProcesses,
        spoof.excludeFromDataIsolation,
      ].filter(Boolean).length;
    case 'tweaks':
      return [
        spoof.fpsUnlock > 0,
        spoof.disableThermalThrottle,
        spoof.graphicsApi !== 'default',
        spoof.highTouchSampling,
        spoof.disableResolutionScale,
        spoof.gameModeBoost,
      ].filter(Boolean).length;
    case 'privacy':
      return [
        spoof.hideOtherApps,
        spoof.hideFolders,
        spoof.hideAllRootFiles,
        spoof.hideAllPublicRootFiles,
        spoof.hideModulePathKernel,
        spoof.hideDeveloperOptions,
        spoof.hideAccessibilityServices,
        spoof.blockAccessibility,
        spoof.hideKeyboard,
        spoof.hideDevicePolicy,
        spoof.invertLaunchProtection,
        spoof.hideEmulatorTraces,
        spoof.hideXposedFramework,
        spoof.hideContacts,
        spoof.hideCallLogs,
        spoof.hideCalendar,
        spoof.hideSms,
        spoof.clipboardProtect,
      ].filter(Boolean).length;
  }
}

export function countTotalSpoofs(spoof: PackageSpoofConfig): number {
  const categories: SpoofCategoryKey[] = [
    'identifiers',
    'hardware',
    'sim',
    'network',
    'location',
    'system',
    'webapp',
    'tweaks',
    'privacy',
  ];
  return categories.reduce((sum, cat) => sum + countCategorySpoofs(spoof, cat), 0) + (spoof.randomizeIdsEachLaunch ? 1 : 0);
}

export function countActivePatches(patches: InstallPatch[]): number {
  return patches.filter((p) => p.enabled).length;
}

export function computeLuhnCheckDigit(digits14: string): number {
  let sum = 0;
  for (let i = 0; i < digits14.length; i++) {
    let n = Number(digits14[i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return (10 - (sum % 10)) % 10;
}

export function isValidImei(imei: string): boolean {
  if (!/^\d{15}$/.test(imei)) return false;
  return computeLuhnCheckDigit(imei.slice(0, 14)) === Number(imei[14]);
}

export function generateLuhnImei(tac = '35849211'): string {
  const prefix = tac.replace(/\D/g, '').slice(0, 8).padEnd(8, '3');
  let body = prefix;
  while (body.length < 14) {
    body += Math.floor(Math.random() * 10).toString();
  }
  return `${body}${computeLuhnCheckDigit(body)}`;
}

export function isValidMac(mac: string): boolean {
  return /^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/.test(mac);
}

export function generateRandomMac(oui?: string): string {
  const bytes: string[] = [];
  if (oui && /^([0-9A-Fa-f]{2}:){2}[0-9A-Fa-f]{2}$/.test(oui)) {
    bytes.push(...oui.toUpperCase().split(':'));
  } else {
    // Locally administered unicast byte
    const first = ((Math.floor(Math.random() * 256) & 0xfc) | 0x02).toString(16).padStart(2, '0').toUpperCase();
    bytes.push(first);
  }
  while (bytes.length < 6) {
    bytes.push(Math.floor(Math.random() * 256).toString(16).padStart(2, '0').toUpperCase());
  }
  return bytes.join(':');
}

export function generateSsaid(): string {
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 16; i++) {
    out += hex[Math.floor(Math.random() * 16)];
  }
  return out;
}

export function generateUuid(): string {
  const seg = (len: number) => {
    const hex = '0123456789abcdef';
    let s = '';
    for (let i = 0; i < len; i++) s += hex[Math.floor(Math.random() * 16)];
    return s;
  };
  return `${seg(8)}-${seg(4)}-4${seg(3)}-a${seg(3)}-${seg(12)}`;
}

export function formatShortId(value: string, length = 8): string {
  if (!value) return 'Off';
  return value.length > length ? `${value.slice(0, length)}...` : value;
}

export function filterDevices(
  devices: DeviceProfile[],
  query: string,
  brand: string,
  sortMode: 'default' | 'name' | 'apps',
  appCountByDevice: Record<string, number>
): DeviceProfile[] {
  const q = query.trim().toLowerCase();
  const filtered = devices.filter((d) => {
    const matchesBrand = brand === 'All brands' || d.brand === brand;
    if (!matchesBrand) return false;
    if (!q) return true;
    return (
      d.name.toLowerCase().includes(q) ||
      d.model.toLowerCase().includes(q) ||
      d.brand.toLowerCase().includes(q) ||
      d.cpu.toLowerCase().includes(q) ||
      d.gpu.toLowerCase().includes(q)
    );
  });

  if (sortMode === 'default') return filtered;
  return [...filtered].sort((a, b) => {
    // Keep system pins at top
    if (a.isSystem && !b.isSystem) return -1;
    if (!a.isSystem && b.isSystem) return 1;
    if (a.isRandom && !b.isRandom) return -1;
    if (!a.isRandom && b.isRandom) return 1;
    if (sortMode === 'name') return a.name.localeCompare(b.name);
    return (appCountByDevice[b.id] ?? 0) - (appCountByDevice[a.id] ?? 0);
  });
}

export function filterPackages(
  packages: PackageEntry[],
  query: string,
  filter: PackageFilter,
  deviceNameById: Record<string, string>
): PackageEntry[] {
  const q = query.trim().toLowerCase();
  return packages.filter((pkg) => {
    if (filter === 'installed' && !pkg.installed) return false;
    if (filter === 'blocked' && !pkg.blocked) return false;
    if (filter === 'cpu' && !pkg.spoof.cpuSpoof && !pkg.spoof.blockCpu) return false;
    if (filter === 'gpu' && !pkg.spoof.gpuSpoof) return false;
    if (filter === 'battery' && !pkg.spoof.batterySpoof) return false;
    if (filter === 'hidden' && !pkg.spoof.hideOtherApps && !pkg.spoof.hideModulePathKernel && !pkg.spoof.hideEmulatorTraces) return false;
    if (filter === 'location' && !pkg.spoof.fakeLocation) return false;
    if (filter === 'proxy' && !pkg.spoof.assignedProxyNodeId && !pkg.spoof.hideVpn && !pkg.spoof.hideLocalProxyPorts) return false;
    if (filter === 'sensor' && !pkg.spoof.sensorSpoof && !pkg.spoof.gyroOffsetEnabled) return false;

    if (!q) return true;
    const deviceName = (deviceNameById[pkg.deviceProfileId] ?? '').toLowerCase();
    return (
      pkg.displayName.toLowerCase().includes(q) ||
      pkg.packageName.toLowerCase().includes(q) ||
      deviceName.includes(q)
    );
  });
}

export function countAppsPerDevice(packages: PackageEntry[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const pkg of packages) {
    counts[pkg.deviceProfileId] = (counts[pkg.deviceProfileId] ?? 0) + 1;
  }
  return counts;
}

export function exportCopgConfig(
  devices: DeviceProfile[],
  packages: PackageEntry[],
  hooks: GlobalHooksState,
  deepModules?: DeepModulesState
): string {
  const payload = {
    schema: 'copg-next/v3-open',
    edition: 'free-open',
    generatedAt: new Date().toISOString(),
    systemServerSpoofs: hooks.systemServerSpoofs,
    globalHooks: {
      imei: hooks.globalImeiEnabled ? [hooks.globalImei1, hooks.globalImei2] : null,
      wifiMac: hooks.wifiMacEnabled ? hooks.wifiMacAddress : null,
      disableFlagSecure: hooks.disableFlagSecure,
      keepOverlayWindows: hooks.keepOverlayWindows,
      noStorageRestrict: hooks.noStorageRestrict,
      concurrentMic: hooks.concurrentMic,
      recordInternalAudio: hooks.recordInternalAudio,
      advertisingId: hooks.advertisingId,
      installPatches: hooks.installPatches.filter((p) => p.enabled).map((p) => p.id),
    },
    ...(deepModules ? { deepModules } : {}),
    devices: Object.fromEntries(
      devices
        .filter((d) => !d.isSystem && !d.isRandom)
        .map((d) => [
          d.id,
          {
            BRAND: d.brand,
            MODEL: d.model,
            MANUFACTURER: d.manufacturer,
            DEVICE: d.device,
            BOARD: d.board,
            HARDWARE: d.hardware,
            FINGERPRINT: d.fingerprint,
            SDK: d.sdk,
            CPU: d.cpu,
            GPU: d.gpu,
          },
        ])
    ),
    packages: Object.fromEntries(
      packages.map((p) => [
        p.packageName,
        {
          name: p.displayName,
          profile: p.deviceProfileId,
          enabled: p.enabled,
          blocked: p.blocked,
          spoofs: countTotalSpoofs(p.spoof),
          cpuSpoof: p.spoof.cpuSpoof ? p.spoof.cpuModel : false,
          blockCpu: p.spoof.blockCpu,
          gpuSpoof: p.spoof.gpuSpoof ? { mode: p.spoof.gpuMode, model: p.spoof.gpuModel } : false,
          gyroOffset: p.spoof.gyroOffsetEnabled
            ? { x: p.spoof.gyroX, y: p.spoof.gyroY, z: p.spoof.gyroZ }
            : false,
          batterySpoof: p.spoof.batterySpoof
            ? {
                level: p.spoof.batteryLevel,
                temperatureC: p.spoof.batteryTemperature,
                temperatureTenthsC: Math.round(p.spoof.batteryTemperature * 10),
                health: p.spoof.batteryHealth,
                status: p.spoof.batteryStatus,
                plugged: p.spoof.batteryPlugged,
              }
            : false,
          cellSpoof: p.spoof.cellSpoof
            ? {
                lac: p.spoof.cellLac,
                cid: p.spoof.cellCid,
                rssiDbm: p.spoof.cellRssiDbm,
                radio: p.spoof.cellRadioType,
              }
            : false,
          fakeLocation: p.spoof.fakeLocation
            ? {
                lat: p.spoof.latitude,
                lng: p.spoof.longitude,
                altitude: p.spoof.altitude,
                accuracy: p.spoof.accuracy,
                coordSystem: p.spoof.coordSystem,
                stripMockFlag: p.spoof.stripMockFlag,
                gnssSatellites: p.spoof.gnssSatellites,
              }
            : false,
          hideVpn: p.spoof.hideVpn ? p.spoof.vpnHideLayer : false,
          proxyNodeId: p.spoof.assignedProxyNodeId || null,
          hideApps: p.spoof.hideOtherApps ? p.spoof.hideMode : false,
          hideEmulator: p.spoof.hideEmulatorTraces ? p.spoof.emulatorPreset : false,
          isolatedProfileId: p.spoof.isolatedProfileId,
        },
      ])
    ),
  };
  return JSON.stringify(payload, null, 2);
}

export function validateBackupPayload(raw: string): { ok: true; data: Partial<CopgPersistedState> } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Backup must be a valid JSON object.' };
    }
    const hasKnown =
      Array.isArray(parsed.devices) ||
      Array.isArray(parsed.packages) ||
      (parsed.globalHooks && typeof parsed.globalHooks === 'object') ||
      (parsed.settings && typeof parsed.settings === 'object');
    if (!hasKnown) {
      return { ok: false, error: 'JSON does not contain COPG devices, packages, hooks, or settings.' };
    }
    return { ok: true, data: parsed as Partial<CopgPersistedState> };
  } catch {
    return { ok: false, error: 'Could not parse JSON backup. Check syntax and try again.' };
  }
}

export interface ShellCommandResult {
  lines: string[];
  clear?: boolean;
}

export function runShellCommand(
  input: string,
  context: {
    devicesCount: number;
    packagesCount: number;
    activePatches: number;
    systemServerActive: boolean;
    moduleVersion: string;
    packageNames: string[];
    deepModules?: DeepModulesState;
  }
): ShellCommandResult {
  const trimmed = input.trim();
  if (!trimmed) return { lines: [] };

  const [cmd, arg] = trimmed.split(/\s+/);
  const lower = cmd.toLowerCase();

  if (lower === 'clear') {
    return { lines: [], clear: true };
  }
  if (lower === 'help') {
    return {
      lines: [
        'Available commands:',
        '  status           Show module & system-server status',
        '  id               Print current shell uid/gid',
        '  uname -a         Print kernel string',
        '  getprop [key]    Read spoofed system properties',
        '  lsmod            List loaded COPG / KernelSU modules',
        '  gyro             Show GyroHook & VirtualSensor state',
        '  specter          Show keybox, TEESimulator & ROM clean state',
        '  vpnhide          Show VPN Hide Next Java/Kernel rules',
        '  proxy            Show Magic V2Ray / sing-box / Kasumi status',
        '  portal           Show Portal / AnyDoor GNSS & cell tower state',
        '  emu              Show Hide My Emulator detection vectors',
        '  copg version     Show COPG module version (Open Edition)',
        '  copg hooks       Print active global hook summary',
        '  copg list        List first 10 configured packages',
        '  clear            Clear console buffer',
      ],
    };
  }
  if (lower === 'id') {
    return { lines: ['uid=0(root) gid=0(root) groups=0(root) context=u:r:ksu:s0'] };
  }
  if (lower === 'uname') {
    return { lines: ['Linux localhost 4.19.404R #1 SMP PREEMPT aarch64 Android'] };
  }
  if (lower === 'status') {
    return {
      lines: [
        `COPG ${context.moduleVersion} (Open Edition · All Modules Unlocked)`,
        `system_server spoofs: ${context.systemServerActive ? 'ACTIVE' : 'DISABLED'}`,
        `devices: ${context.devicesCount} | packages: ${context.packagesCount} | install_patches: ${context.activePatches}/7`,
        'zygisk_host: Zygisk Next v1.5.3 (active)',
        'cpu_redirect: NoMount v23 (traceless)',
      ],
    };
  }
  if (lower === 'lsmod') {
    return {
      lines: [
        'nomount_v23            active  /proc/cpuinfo redirect',
        'zygisk_next            active  v1.5.3-880-c7afa8e-release',
        'specter_integrity      active  keybox + TEESimulator',
        'vpnhide_next_kmod      active  gki2 kprobe/kretprobe',
        'gyrohook_vs            active  socket/uprobe + 5 fused sensors',
        'portal_anydoor         active  system_server + cell + gnss',
        'magic_singbox_proxy    active  dual-core netfilter daemon',
        'copg_sysftest          active  v7.9.2-sysftest (open)',
      ],
    };
  }
  if (lower === 'gyro' && context.deepModules) {
    const g = context.deepModules.gyroSensor;
    const onCount = Object.values(g.emulatedSensors).filter(Boolean).length;
    return {
      lines: [
        `gyrohook: ${g.enabled ? 'ACTIVE' : 'OFF'} mode=${g.hookMode}`,
        `offset_xyz: (${g.gyroX.toFixed(2)}, ${g.gyroY.toFixed(2)}, ${g.gyroZ.toFixed(2)}) rad/s`,
        `socket_server: ${g.socketServerEnabled ? `0.0.0.0:${g.socketPort}` : 'disabled'}`,
        `virtual_sensor: ${g.virtualSensorEnabled ? `${onCount}/5 sensors fused` : 'off'}`,
      ],
    };
  }
  if (lower === 'specter' && context.deepModules) {
    const s = context.deepModules.specter;
    return {
      lines: [
        `specter: ${s.enabled ? 'ACTIVE' : 'OFF'} keybox=${s.keyboxSource} status=${s.keyboxStatus}`,
        `teesimulator: ${s.teeSimulatorEnabled ? 'on' : 'off'} widevine_l1=${s.widevineL1Spoof ? 'on' : 'off'}`,
        `verified_boot: ${s.verifiedBootState} bootloader_locked=${s.bootloaderLockedSpoof}`,
        `security_patch: ${s.liveSecurityPatch} scope_watch=${s.scopeWatchMode}`,
      ],
    };
  }
  if (lower === 'vpnhide' && context.deepModules) {
    const v = context.deepModules.vpnHide;
    return {
      lines: [
        `vpnhide_next: ${v.enabled ? 'ACTIVE' : 'OFF'} java_ipc=${v.javaBinderHook}`,
        `native_backend: ${v.nativeBackend} fwmark_sanitize=${v.sanitizeFwmark}`,
        `port_rules_active: ${v.portRules.filter((r) => r.enabled).length}/${v.portRules.length}`,
      ],
    };
  }
  if (lower === 'proxy' && context.deepModules) {
    const p = context.deepModules.proxyEngine;
    const activeNode = p.nodes.find((n) => n.id === p.activeNodeId);
    return {
      lines: [
        `proxy_engine: ${p.enabled ? 'RUNNING' : 'STOPPED'} core=${p.core} mode=${p.mode}`,
        `outbound: ${activeNode ? `${activeNode.name} (${activeNode.protocol})` : 'none'}`,
        `dns: ${p.dnsProtocol} fakeip=${p.fakeIpEnabled} rules=${p.rules.filter((r) => r.enabled).length}`,
      ],
    };
  }
  if (lower === 'portal' && context.deepModules) {
    const pt = context.deepModules.portalEnv;
    return {
      lines: [
        `portal_anydoor: ${pt.enabled ? 'ACTIVE' : 'OFF'} strip_mock=${pt.stripMockProviderFlag}`,
        `gnss: sats=${pt.satelliteCount} snr=${pt.avgSnrDbHz}dBHz coord=${pt.coordSystem}`,
        `cell: mcc=${pt.mcc} mnc=${pt.mnc} lac=${pt.lac} cid=${pt.cid}`,
        `fake_wifi_aps: ${pt.fakeWifiAps.length}`,
      ],
    };
  }
  if (lower === 'emu' && context.deepModules) {
    const e = context.deepModules.emulatorStealth;
    const count = Object.values(e.vectors).filter(Boolean).length;
    return {
      lines: [
        `hide_my_emulator: ${e.enabled ? 'ACTIVE' : 'OFF'} preset=${e.preset}`,
        `active_vectors: ${count}/12`,
      ],
    };
  }
  if (lower === 'getprop') {
    if (arg) {
      const map: Record<string, string> = {
        'ro.build.version.release': '16',
        'ro.build.version.sdk': '36',
        'ro.product.cpu.abilist': 'arm64-v8a,armeabi-v7a,armeabi',
        'ro.kernel.version': '4.19.404R',
        'ro.boot.verifiedbootstate': context.deepModules?.specter.verifiedBootState ?? 'green',
        'ro.boot.flash.locked': context.deepModules?.specter.bootloaderLockedSpoof ? '1' : '0',
      };
      return { lines: [map[arg] ?? `[${arg}]: (unset)`] };
    }
    return {
      lines: [
        '[ro.build.version.release]: [16]',
        '[ro.build.version.sdk]: [36]',
        '[ro.product.cpu.abilist]: [arm64-v8a,armeabi-v7a,armeabi]',
        '[ro.boot.verifiedbootstate]: [' + (context.deepModules?.specter.verifiedBootState ?? 'green') + ']',
        '[persist.copg.system_server]: [' + (context.systemServerActive ? '1' : '0') + ']',
      ],
    };
  }
  if (lower === 'copg') {
    if (arg === 'version') {
      return { lines: [`COPG ${context.moduleVersion} · Open Edition (Free, All Modules Unlocked)`] };
    }
    if (arg === 'hooks') {
      return {
        lines: [
          `install_patches: ${context.activePatches}/7 enabled`,
          `system_server: ${context.systemServerActive ? 'active' : 'off'}`,
          `hooked_packages: ${context.packagesCount}`,
        ],
      };
    }
    if (arg === 'list') {
      return {
        lines: [
          ...context.packageNames.slice(0, 10).map((n) => `  ${n}`),
          context.packageNames.length > 10 ? `  ... (${context.packageNames.length - 10} more)` : '',
        ].filter(Boolean),
      };
    }
    return { lines: ['usage: copg <version|hooks|list>'] };
  }

  return { lines: [`sh: ${cmd}: command not found (try "help")`] };
}

export function nowTimeLabel(): string {
  const d = new Date();
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':');
}
