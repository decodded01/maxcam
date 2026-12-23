import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateCoherentIdentity,
  generateCoherentImeiPair,
  generateCoherentImsi,
  parseMccMnc,
  syncActiveProfileAcrossState,
} from './profileSync';
import { isValidImei } from './copgLogic';
import { getDefaultState } from './storage';
import type { SpoofProfile } from '../types/copg';

test('generateCoherentImeiPair produces Luhn-valid IMEIs with brand TAC', () => {
  const { imei1, imei2 } = generateCoherentImeiPair('Google');
  assert.equal(isValidImei(imei1), true);
  assert.equal(isValidImei(imei2), true);
  assert.equal(imei1.slice(0, 8), imei2.slice(0, 8));
  assert.notEqual(imei1, imei2);
});

test('generateCoherentImsi strictly matches MCC+MNC prefix', () => {
  const imsi = generateCoherentImsi('208 01');
  assert.equal(imsi.length, 15);
  assert.equal(imsi.startsWith('20801'), true);
});

test('parseMccMnc handles spaced and compact formats', () => {
  assert.deepEqual(parseMccMnc('262 01'), { mcc: 262, mnc: 1, rawMcc: '262', rawMnc: '01' });
  assert.deepEqual(parseMccMnc('310260'), { mcc: 310, mnc: 260, rawMcc: '310', rawMnc: '260' });
});

test('generateCoherentIdentity aligns country, phone, carrier, and coordinates', () => {
  const id = generateCoherentIdentity(
    { brand: 'Samsung', name: 'Galaxy S25 Ultra' },
    { iso: 'FR', country: 'France' },
    '208 01'
  );
  assert.equal(isValidImei(id.imei1), true);
  assert.equal(id.mcc, 208);
  assert.equal(id.mnc, 1);
  assert.equal(id.imsi.startsWith('20801'), true);
  assert.equal(id.phoneNumber.startsWith('+33'), true);
  assert.equal(id.locationLabel, 'Paris, FR');
  assert.ok(Math.abs(id.latitude - 48.8566) < 0.05);
  assert.ok(Math.abs(id.longitude - 2.3522) < 0.05);
});

test('syncActiveProfileAcrossState propagates identity, carrier, patch, and valid apps everywhere', () => {
  const base = getDefaultState();
  const id = generateCoherentIdentity(
    { brand: 'Google', name: 'Pixel 10 Pro XL' },
    { iso: 'DE', country: 'Germany' },
    '262 01'
  );
  const profile: SpoofProfile = {
    ...base.spoofProfiles[0],
    appliedPackageIds: ['pkg-1', 'non-existent-pkg'],
    securityPatch: '2026-09-05',
    carrierName: 'Telekom',
    mccMnc: '262 01',
    countryCode: 'DE',
    countryName: 'Germany',
    identity: id,
    gpsPointSet: true,
  };
  const synced = syncActiveProfileAcrossState(base, profile);
  assert.equal(synced.activeProfileId, profile.id);
  assert.equal(synced.deepModules.portalEnv.mcc, 262);
  assert.equal(synced.deepModules.portalEnv.mnc, 1);
  assert.equal(synced.deepModules.specter.liveSecurityPatch, '2026-09-05');
  assert.equal(synced.deepModules.specter.pif.securityPatch, '2026-09-05');
  assert.equal(synced.globalHooks.globalImei1, id.imei1);
  assert.equal(synced.globalHooks.wifiMacAddress, id.wifiMac);
  // Invalid package ID pruned from active profile so counts never diverge
  const savedProfile = synced.spoofProfiles.find((p) => p.id === profile.id)!;
  assert.deepEqual(savedProfile.appliedPackageIds, ['pkg-1']);
  const pkg1 = synced.packages.find((p) => p.id === 'pkg-1')!;
  assert.equal(pkg1.spoof.imei, id.imei1);
  assert.equal(pkg1.spoof.mccMnc, '262 01');
  assert.equal(pkg1.spoof.securityPatch, '2026-09-05');
  assert.equal(pkg1.spoof.latitude, id.latitude);
});
