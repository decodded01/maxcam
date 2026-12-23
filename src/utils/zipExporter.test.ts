import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  buildDiagnosticBundleEntries,
  createDiagnosticZipUint8Array,
} from './zipExporter';
import {
  SYSTEM_INFO,
  INITIAL_DEEP_MODULES,
  INITIAL_DEVICES,
  INITIAL_GLOBAL_HOOKS,
  INITIAL_INTEGRATIONS,
  INITIAL_PACKAGES,
  INITIAL_VIRTUAL_CAMERA,
} from '../data/presets';

const sampleInput = () => {
  const packages = INITIAL_PACKAGES.map((pkg, idx) =>
    idx === 0
      ? {
          ...pkg,
          spoof: {
            ...pkg.spoof,
            batterySpoof: true,
            batteryLevel: 42,
            batteryTemperature: 36.2,
            batteryHealth: 'cold' as const,
            batteryStatus: 'charging' as const,
            batteryPlugged: 'usb' as const,
          },
        }
      : pkg
  );

  return {
    systemInfo: SYSTEM_INFO,
    devices: INITIAL_DEVICES,
    packages,
    globalHooks: INITIAL_GLOBAL_HOOKS,
    deepModules: INITIAL_DEEP_MODULES,
    integrations: INITIAL_INTEGRATIONS,
    virtualCamera: INITIAL_VIRTUAL_CAMERA,
    logs: [
      { id: '1', time: '12:00:01', level: 'info' as const, message: 'COPG console ready' },
      { id: '2', time: '12:00:02', level: 'warn' as const, message: 'Battery spoof applied' },
    ],
  };
};

test('buildDiagnosticBundleEntries includes all diagnostic, integrity, and ReCam files', () => {
  const input = sampleInput();
  const { files, preview } = buildDiagnosticBundleEntries(input);
  const expectedPaths = [
    'summary.txt',
    'logs/console.log',
    'device/system-info.json',
    'device/battery-spoofs.json',
    'config/copg-config.json',
    'config/global-hooks.json',
    'config/deep-modules.json',
    'integrity/injector.toml',
    'integrity/config.toml',
    'integrity/pif.json',
    'camera/recam-settings.json',
  ];

  assert.deepEqual(Object.keys(files), expectedPaths);
  assert.equal(preview.length, 11);
  assert.ok(preview.every((item) => item.sizeBytes > 0));
  assert.ok(files['summary.txt'].includes('Battery Spoof Enabled Apps: 1'));
  assert.ok(files['logs/console.log'].includes('Battery spoof applied'));

  const batteryReport = JSON.parse(files['device/battery-spoofs.json']);
  assert.equal(batteryReport.length, 1);
  assert.equal(batteryReport[0].level, 42);
  assert.equal(batteryReport[0].temperatureTenthsC, 362);
  assert.equal(batteryReport[0].health, 'cold');
  assert.equal(batteryReport[0].status, 'charging');
  assert.equal(batteryReport[0].plugged, 'usb');
  assert.ok(files['integrity/injector.toml'].includes('[scope]'));
  assert.ok(JSON.parse(files['camera/recam-settings.json']).settings.injectionMode === 'cameraserver');
});

test('createDiagnosticZipUint8Array creates a valid DEFLATE ZIP readable by JSZip', async () => {
  const bytes = await createDiagnosticZipUint8Array(sampleInput());
  assert.equal(bytes[0], 0x50); // 'P'
  assert.equal(bytes[1], 0x4b); // 'K'

  const loaded = await JSZip.loadAsync(bytes);
  const entryNames = Object.values(loaded.files)
    .filter((f) => !f.dir)
    .map((f) => f.name)
    .sort();
  assert.deepEqual(entryNames, [
    'camera/recam-settings.json',
    'config/copg-config.json',
    'config/deep-modules.json',
    'config/global-hooks.json',
    'device/battery-spoofs.json',
    'device/system-info.json',
    'integrity/config.toml',
    'integrity/injector.toml',
    'integrity/pif.json',
    'logs/console.log',
    'summary.txt',
  ]);

  const summaryText = await loaded.file('summary.txt')!.async('string');
  assert.ok(summaryText.includes('COPG Diagnostic Bundle'));
  assert.ok(summaryText.includes('Open / Free'));

  const configText = await loaded.file('config/copg-config.json')!.async('string');
  const parsedConfig = JSON.parse(configText);
  assert.equal(parsedConfig.schema, 'copg-next/v3-open');
});
