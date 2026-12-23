import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCustomMyKeymintToml,
  buildPifJson,
  parseAndValidateKeyboxXml,
  runIntegrityConflictScan,
} from './keyboxLogic';
import { INITIAL_DEEP_MODULES, INITIAL_GLOBAL_HOOKS } from '../data/presets';

const SAMPLE_VALID_KEYBOX = `<?xml version="1.0"?>
<AndroidAttestation>
  <NumberOfKeyboxes>1</NumberOfKeyboxes>
  <Keybox DeviceID="maxcam-test-01">
    <Key algorithm="ecdsa">
      <PrivateKey format="pem">-----BEGIN EC PRIVATE KEY-----FAKE-----END EC PRIVATE KEY-----</PrivateKey>
      <CertificateChain>
        <NumberOfCertificates>2</NumberOfCertificates>
        <Certificate format="pem">CERT1</Certificate>
        <Certificate format="pem">CERT2</Certificate>
      </CertificateChain>
    </Key>
    <Key algorithm="rsa">
      <PrivateKey format="pem">-----BEGIN RSA PRIVATE KEY-----FAKE-----END RSA PRIVATE KEY-----</PrivateKey>
      <CertificateChain>
        <NumberOfCertificates>2</NumberOfCertificates>
        <Certificate format="pem">RCERT1</Certificate>
        <Certificate format="pem">RCERT2</Certificate>
      </CertificateChain>
    </Key>
  </Keybox>
</AndroidAttestation>`;

test('parseAndValidateKeyboxXml parses valid RSA + ECDSA keybox', () => {
  const res = parseAndValidateKeyboxXml(SAMPLE_VALID_KEYBOX);
  assert.equal(res.ok, true);
  assert.equal(res.hasEc, true);
  assert.equal(res.hasRsa, true);
  assert.equal(res.ecCertCount, 2);
  assert.equal(res.rsaCertCount, 2);
  assert.equal(res.deviceId, 'maxcam-test-01');
  assert.equal(res.status, 'valid');
});

test('parseAndValidateKeyboxXml rejects XXE DOCTYPE/ENTITY declarations', () => {
  const malicious = `<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>${SAMPLE_VALID_KEYBOX}`;
  const res = parseAndValidateKeyboxXml(malicious);
  assert.equal(res.ok, false);
  assert.match(res.error ?? '', /DOCTYPE|ENTITY/i);
});

test('parseAndValidateKeyboxXml rejects empty or malformed XML', () => {
  assert.equal(parseAndValidateKeyboxXml('').ok, false);
  assert.equal(parseAndValidateKeyboxXml('<root></root>').ok, false);
});

test('parseAndValidateKeyboxXml warns when certificate chain has fewer than 2 certs', () => {
  const singleCert = `<AndroidAttestation><Keybox DeviceID="short">
    <Key algorithm="ecdsa">
      <PrivateKey format="pem">KEY</PrivateKey>
      <CertificateChain><Certificate format="pem">ONLY1</Certificate></CertificateChain>
    </Key>
  </Keybox></AndroidAttestation>`;
  const res = parseAndValidateKeyboxXml(singleCert);
  assert.equal(res.ok, true);
  assert.equal(res.status, 'warning');
  assert.equal(res.ecCertCount, 1);
});

test('buildCustomMyKeymintToml maps auto, leaf, cert, skip modes properly', () => {
  const { injectorToml, configToml } = buildCustomMyKeymintToml({
    specter: INITIAL_DEEP_MODULES.specter,
    activeKeyboxName: 'pixel-keybox.xml',
    targets: [
      { packageName: 'com.google.android.gms', mode: 'auto', enabled: true },
      { packageName: 'com.android.vending', mode: 'leaf', enabled: true },
      { packageName: 'com.google.android.gsf', mode: 'cert', enabled: true },
      { packageName: 'com.example.skip', mode: 'skip', enabled: true },
    ],
  });
  assert.match(injectorToml, /"com\.google\.android\.gms"/);
  assert.match(injectorToml, /"com\.android\.vending!"/);
  assert.match(injectorToml, /"com\.google\.android\.gsf\?"/);
  assert.doesNotMatch(injectorToml, /packages = \[.*"com\.example\.skip"/);
  assert.match(configToml, /tee_simulator = true/);
});

test('buildPifJson outputs valid JSON with v4.10-inject-s flags', () => {
  const json = buildPifJson(INITIAL_DEEP_MODULES.specter.pif);
  const parsed = JSON.parse(json) as Record<string, unknown>;
  assert.equal(typeof parsed.FINGERPRINT, 'string');
  assert.equal(typeof parsed.spoofBuild, 'boolean');
  assert.equal(typeof parsed.spoofSdkPlayStore, 'boolean');
});

test('runIntegrityConflictScan catches dual keystore hook conflict', () => {
  const findings = runIntegrityConflictScan({
    specter: {
      ...INITIAL_DEEP_MODULES.specter,
      teeSimulatorEnabled: true,
      pif: { ...INITIAL_DEEP_MODULES.specter.pif, spoofProvider: true },
    },
    globalHooks: INITIAL_GLOBAL_HOOKS,
    vpnHideEnabled: true,
    configuredTargetCount: 3,
  });
  assert.ok(findings.some((f) => f.id === 'dual-keystore-provider'));
});
