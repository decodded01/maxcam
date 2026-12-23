import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countActivePatches,
  countCategorySpoofs,
  countTotalSpoofs,
  exportCopgConfig,
  filterDevices,
  filterPackages,
  generateLuhnImei,
  generateRandomMac,
  isValidImei,
  isValidMac,
  runShellCommand,
  validateBackupPayload,
} from './copgLogic';
import {
  createDefaultSpoof,
  INITIAL_DEEP_MODULES,
  INITIAL_DEVICES,
  INITIAL_GLOBAL_HOOKS,
  INITIAL_PACKAGES,
} from '../data/presets';

test('generateLuhnImei produces valid 15-digit Luhn IMEIs', () => {
  const imei = generateLuhnImei('35849211');
  assert.equal(imei.length, 15);
  assert.equal(isValidImei(imei), true);
  assert.equal(isValidImei('358492110482710'), false);
});

test('generateRandomMac produces valid uppercase colon-delimited MAC addresses', () => {
  const mac = generateRandomMac();
  assert.equal(isValidMac(mac), true);
  assert.equal(isValidMac('invalid-mac'), false);
});

test('countCategorySpoofs and countTotalSpoofs accurately tally enabled options', () => {
  const spoof = createDefaultSpoof({
    blockCpu: true,
    gpuSpoof: true,
    batterySpoof: true,
    hideOtherApps: true,
    hideDeveloperOptions: true,
    randomizeIdsEachLaunch: true,
  });
  assert.equal(countCategorySpoofs(spoof, 'hardware'), 3);
  assert.equal(countCategorySpoofs(spoof, 'privacy'), 2);
  assert.equal(countTotalSpoofs(spoof), 6);
});

test('countActivePatches tracks toggled install patches', () => {
  assert.equal(countActivePatches(INITIAL_GLOBAL_HOOKS.installPatches), 7);
  const modified = INITIAL_GLOBAL_HOOKS.installPatches.map((p, i) => (i < 2 ? { ...p, enabled: false } : p));
  assert.equal(countActivePatches(modified), 5);
});

test('filterDevices matches brand and search query while preserving system entries', () => {
  const counts = { 'redmagic-9-pro': 17, 'xiaomi-13-pro': 2 };
  const redmagic = filterDevices(INITIAL_DEVICES, 'NX769J', 'All brands', 'default', counts);
  assert.equal(redmagic.length, 1);
  assert.equal(redmagic[0].name, 'REDMAGIC 9 Pro');

  const xiaomiOnly = filterDevices(INITIAL_DEVICES, '', 'Xiaomi', 'name', counts);
  assert.ok(xiaomiOnly.every((d) => d.brand === 'Xiaomi'));
});

test('filterPackages filters by gpu, battery, hidden, location, and search', () => {
  const deviceMap = Object.fromEntries(INITIAL_DEVICES.map((d) => [d.id, d.name]));
  const gpuPkgs = filterPackages(INITIAL_PACKAGES, '', 'gpu', deviceMap);
  assert.ok(gpuPkgs.length > 0 && gpuPkgs.every((p) => p.spoof.gpuSpoof));

  const customPkgs = INITIAL_PACKAGES.map((p, i) =>
    i === 0
      ? {
          ...p,
          spoof: {
            ...p.spoof,
            batterySpoof: true,
            batteryLevel: 72,
            batteryTemperature: 31.4,
            batteryHealth: 'overheat' as const,
            batteryStatus: 'charging' as const,
            batteryPlugged: 'ac' as const,
          },
        }
      : p
  );
  const batteryPkgs = filterPackages(customPkgs, '', 'battery', deviceMap);
  assert.equal(batteryPkgs.length, 1);
  assert.equal(batteryPkgs[0].spoof.batteryLevel, 72);

  const locPkgs = filterPackages(INITIAL_PACKAGES, '', 'location', deviceMap);
  assert.ok(locPkgs.some((p) => p.packageName === 'dml.epresensi.sleman'));

  const customWithProxySensor = customPkgs.map((p, i) =>
    i === 1
      ? {
          ...p,
          spoof: { ...p.spoof, assignedProxyNodeId: 'node-sg-1', gyroOffsetEnabled: true },
        }
      : p
  );
  const proxyFiltered = filterPackages(customWithProxySensor, '', 'proxy', deviceMap);
  const sensorFiltered = filterPackages(customWithProxySensor, '', 'sensor', deviceMap);
  assert.ok(proxyFiltered.some((p) => p.packageName === customWithProxySensor[1].packageName));
  assert.ok(proxyFiltered.every((p) => p.spoof.assignedProxyNodeId || p.spoof.hideVpn || p.spoof.hideLocalProxyPorts));
  assert.ok(sensorFiltered.some((p) => p.packageName === customWithProxySensor[1].packageName));
  assert.ok(sensorFiltered.every((p) => p.spoof.sensorSpoof || p.spoof.gyroOffsetEnabled));

  const search = filterPackages(INITIAL_PACKAGES, 'brawl', 'all', deviceMap);
  assert.equal(search.length, 1);
  assert.equal(search[0].displayName, 'Brawl Stars');
});

test('runShellCommand returns structured output, deep module status, and handles clear', () => {
  const ctx = {
    devicesCount: 30,
    packagesCount: 78,
    activePatches: 7,
    systemServerActive: true,
    moduleVersion: 'v7.9.2-sysftest',
    packageNames: ['com.supercell.brawlstars'],
    deepModules: INITIAL_DEEP_MODULES,
  };
  const status = runShellCommand('status', ctx);
  assert.ok(status.lines.some((l) => l.includes('devices: 30')));
  assert.ok(runShellCommand('gyro', ctx).lines.length > 0);
  assert.ok(runShellCommand('specter', ctx).lines.length > 0);
  assert.ok(runShellCommand('vpnhide', ctx).lines.length > 0);
  assert.ok(runShellCommand('proxy', ctx).lines.length > 0);
  assert.ok(runShellCommand('portal', ctx).lines.length > 0);
  assert.ok(runShellCommand('emu', ctx).lines.length > 0);
  assert.equal(runShellCommand('clear', ctx).clear, true);
});

test('exportCopgConfig exports battery spoof tenthsC and validateBackupPayload round-trips safely', () => {
  const pkgs = INITIAL_PACKAGES.map((p, i) =>
    i === 0
      ? {
          ...p,
          spoof: {
            ...p.spoof,
            batterySpoof: true,
            batteryLevel: 65,
            batteryTemperature: 33.7,
            batteryHealth: 'good' as const,
            batteryStatus: 'discharging' as const,
            batteryPlugged: 'none' as const,
          },
        }
      : p
  );
  const json = exportCopgConfig(INITIAL_DEVICES, pkgs, INITIAL_GLOBAL_HOOKS, INITIAL_DEEP_MODULES);
  const parsed = JSON.parse(json);
  assert.equal(parsed.schema, 'copg-next/v3-open');
  assert.equal(parsed.edition, 'free-open');
  assert.ok(parsed.deepModules);
  const firstPkg = parsed.packages[pkgs[0].packageName];
  assert.deepEqual(firstPkg.batterySpoof, {
    level: 65,
    temperatureC: 33.7,
    temperatureTenthsC: 337,
    health: 'good',
    status: 'discharging',
    plugged: 'none',
  });

  const good = validateBackupPayload(JSON.stringify({ devices: [], packages: [] }));
  assert.equal(good.ok, true);

  const bad = validateBackupPayload('{invalid');
  assert.equal(bad.ok, false);
});
