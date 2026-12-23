import JSZip from 'jszip';
import type {
  ConsoleLogEntry,
  DeepModulesState,
  DeviceProfile,
  GlobalHooksState,
  IntegrationModule,
  PackageEntry,
  SystemInfo,
  VirtualCameraState,
} from '../types/copg';
import { countActivePatches, exportCopgConfig } from './copgLogic';
import { buildCustomMyKeymintToml, buildPifJson } from './keyboxLogic';

export interface DiagnosticBundleInput {
  systemInfo: SystemInfo;
  devices: DeviceProfile[];
  packages: PackageEntry[];
  globalHooks: GlobalHooksState;
  deepModules?: DeepModulesState;
  integrations: IntegrationModule[];
  logs: ConsoleLogEntry[];
  virtualCamera?: VirtualCameraState;
}

export interface BundleFilePreview {
  path: string;
  description: string;
  sizeBytes: number;
}

export function buildDiagnosticBundleEntries(input: DiagnosticBundleInput): {
  files: Record<string, string>;
  preview: BundleFilePreview[];
} {
  const activePatches = countActivePatches(input.globalHooks.installPatches);
  const batterySpoofed = input.packages.filter((p) => p.spoof.batterySpoof);
  const timestamp = new Date().toISOString();

  const summary = [
    `COPG Diagnostic Bundle — ${input.systemInfo.moduleVersion}`,
    `Generated: ${timestamp}`,
    `Edition: Open / Free (All Modules Unlocked)`,
    '',
    '=== Device & Runtime ===',
    `Android Version: ${input.systemInfo.androidVersion}`,
    `ABI: ${input.systemInfo.abi}`,
    `Zygisk Variant: ${input.systemInfo.zygiskVariant}`,
    `Root Version: ${input.systemInfo.rootVersion}`,
    `GPU: ${input.systemInfo.gpu}`,
    `Kernel Version: ${input.systemInfo.kernelVersion}`,
    '',
    '=== Configuration Summary ===',
    `Device Profiles: ${input.devices.length}`,
    `Packages Configured: ${input.packages.length}`,
    `System-Server Spoofs: ${input.globalHooks.systemServerSpoofs ? 'Active' : 'Inactive'}`,
    `Install Patches Enabled: ${activePatches}/${input.globalHooks.installPatches.length}`,
    `Battery Spoof Enabled Apps: ${batterySpoofed.length}`,
    `Console Log Lines: ${input.logs.length}`,
    '',
    '=== Integrations ===',
    ...input.integrations.map((m) => `- ${m.name} ${m.version} (${m.role}): ${m.status}`),
  ].join('\n');

  const logContent =
    input.logs.length > 0
      ? input.logs.map((l) => `${l.time} [${l.level.toUpperCase()}] ${l.message}`).join('\n')
      : `${timestamp} [INFO] Console log buffer is empty.`;

  const deviceInfoJson = JSON.stringify(
    {
      ...input.systemInfo,
      generatedAt: timestamp,
      edition: 'free-open',
      counts: {
        devices: input.devices.length,
        packages: input.packages.length,
        activeInstallPatches: activePatches,
        batterySpoofPackages: batterySpoofed.length,
      },
      integrations: input.integrations,
    },
    null,
    2
  );

  const batteryReportJson = JSON.stringify(
    batterySpoofed.map((p) => ({
      packageName: p.packageName,
      displayName: p.displayName,
      level: p.spoof.batteryLevel,
      temperatureC: p.spoof.batteryTemperature,
      temperatureTenthsC: Math.round(p.spoof.batteryTemperature * 10),
      health: p.spoof.batteryHealth,
      status: p.spoof.batteryStatus,
      plugged: p.spoof.batteryPlugged,
    })),
    null,
    2
  );

  const omkFiles = input.deepModules
    ? (() => {
        const specter = input.deepModules.specter;
        const activeKb = specter.keyboxRecords.find((k) => k.id === specter.activeKeyboxId);
        const targets = Object.entries(specter.targetAppModes).map(([packageName, mode]) => ({
          packageName,
          mode,
          enabled: specter.targetAppEnabled[packageName] ?? true,
        }));
        const { injectorToml, configToml } = buildCustomMyKeymintToml({
          specter,
          targets,
          activeKeyboxName: activeKb?.name ?? 'keybox.xml',
        });
        return {
          'integrity/injector.toml': injectorToml,
          'integrity/config.toml': configToml,
          'integrity/pif.json': buildPifJson(specter.pif),
        };
      })()
    : {};

  const files: Record<string, string> = {
    'summary.txt': summary,
    'logs/console.log': logContent,
    'device/system-info.json': deviceInfoJson,
    'device/battery-spoofs.json': batteryReportJson,
    'config/copg-config.json': exportCopgConfig(
      input.devices,
      input.packages,
      input.globalHooks,
      input.deepModules
    ),
    'config/global-hooks.json': JSON.stringify(input.globalHooks, null, 2),
    ...(input.deepModules
      ? { 'config/deep-modules.json': JSON.stringify(input.deepModules, null, 2) }
      : {}),
    ...omkFiles,
    ...(input.virtualCamera
      ? {
          'camera/recam-settings.json': JSON.stringify(
            {
              substitutionActive: input.virtualCamera.substitutionActive,
              settings: input.virtualCamera.settings,
              effects: input.virtualCamera.effects,
              color: input.virtualCamera.color,
              slotCount: input.virtualCamera.slots.length,
            },
            null,
            2
          ),
        }
      : {}),
  };

  const descriptions: Record<string, string> = {
    'summary.txt': 'Human-readable diagnostic overview',
    'logs/console.log': `${input.logs.length} timestamped console & logcat entries`,
    'device/system-info.json': 'Android version, ABI, Zygisk, Root, GPU & Kernel info',
    'device/battery-spoofs.json': `${batterySpoofed.length} per-app battery spoof overrides`,
    'config/copg-config.json': 'Unified COPG module configuration export',
    'config/global-hooks.json': 'Global hooks & 7 install patch flags',
    'config/deep-modules.json': 'GyroHook, VirtualSensor, Specter, VPN Hide, Proxy, HMA & Portal',
    'integrity/injector.toml': 'CustomMyKeymint per-app scope (Auto/Leaf/Cert/Skip)',
    'integrity/config.toml': 'CustomMyKeymint & TEESimulator runtime config',
    'integrity/pif.json': 'Play Integrity Fix v4.10-inject-s fingerprint JSON',
    'camera/recam-settings.json': 'ReCam injection mode, memory lanes, UBWC & transform config',
  };

  const preview: BundleFilePreview[] = Object.entries(files).map(([path, content]) => ({
    path,
    description: descriptions[path] ?? 'Archive file',
    sizeBytes: new TextEncoder().encode(content).length,
  }));

  return { files, preview };
}

export async function createDiagnosticZipBlob(input: DiagnosticBundleInput): Promise<{
  blob: Blob;
  filename: string;
  fileCount: number;
  preview: BundleFilePreview[];
}> {
  const { files, preview } = buildDiagnosticBundleEntries(input);
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) {
    zip.file(path, content);
  }
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  return {
    blob,
    filename: `copg-bug-report-${stamp}.zip`,
    fileCount: preview.length,
    preview,
  };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function createDiagnosticZipUint8Array(input: DiagnosticBundleInput): Promise<Uint8Array> {
  const { files } = buildDiagnosticBundleEntries(input);
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) {
    zip.file(path, content);
  }
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}
