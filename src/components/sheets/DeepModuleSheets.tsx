import React, { useState } from 'react';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import type {
  CoordSystem,
  DeviceProfile,
  EmulatorStealthConfig,
  GyroSensorConfig,
  HmaPrivacyConfig,
  PortalEnvConfig,
  ProxyEngineConfig,
  ProxyProtocol,
  ProxyRoutingRule,
  SpecterConfig,
  VpnHideConfig,
} from '../../types/copg';
import { convertCoords } from '../../utils/geoMath';
import { BottomSheet, ToggleSwitch } from '../ui/Primitives';

/* -------- 1. GyroHook + VirtualSensor Sheet -------- */
export function GyroSensorSheet({
  open,
  onClose,
  config,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  config: GyroSensorConfig;
  onChange: (patch: Partial<GyroSensorConfig>, log?: string) => void;
}) {
  const sensorItems: { key: keyof GyroSensorConfig['emulatedSensors']; label: string; desc: string }[] = [
    { key: 'gyroscope', label: 'TYPE_GYROSCOPE', desc: 'Synthesized angular velocity from accel + mag' },
    { key: 'rotationVector', label: 'TYPE_ROTATION_VECTOR', desc: 'Full 3D orientation quaternion fusion' },
    { key: 'geomagneticRotationVector', label: 'TYPE_GEOMAGNETIC_ROTATION_VECTOR', desc: 'Compass-aligned rotation output' },
    { key: 'gravity', label: 'TYPE_GRAVITY', desc: 'Separated gravitational acceleration vector' },
    { key: 'linearAcceleration', label: 'TYPE_LINEAR_ACCELERATION', desc: 'Gravity-compensated motion acceleration' },
  ];

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="GyroHook & VirtualSensor"
      subtitle="AFan4724/GyroHook + frazew/VirtualSensor — live X/Y/Z gyroscope offsets, socket/uprobe hooks, and 5 fused virtual sensors."
      maxWidthClass="md:max-w-[620px]"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl bg-[var(--bg-surface-subtle)] p-4">
          <div>
            <div className="text-[14px] font-bold text-[var(--text-primary)]">Enable GyroHook Engine</div>
            <div className="text-[12px] text-[var(--text-secondary)]">Intercept dispatchSensorEvent in real time</div>
          </div>
          <ToggleSwitch
            label="Enable GyroHook"
            checked={config.enabled}
            onChange={(next) => onChange({ enabled: next }, `GyroHook -> ${next}`)}
          />
        </div>

        <div className="space-y-2">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)]">Hook Architecture</div>
          <div className="grid grid-cols-2 gap-2">
            {([
              { id: 'xposed', label: 'Xposed Hook', desc: 'App-layer dispatchSensorEvent' },
              { id: 'kernel_uprobe', label: 'Kernel uprobe', desc: 'libsensorservice.so reference' },
            ] as const).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChange({ hookMode: m.id }, `GyroHook mode -> ${m.id}`)}
                className={`rounded-2xl border p-3 text-left transition-colors ${
                  config.hookMode === m.id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]'
                }`}
              >
                <div className="text-[13px] font-bold text-[var(--text-primary)]">{m.label}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">{m.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold text-[var(--text-primary)]">Gyroscope X / Y / Z Offsets (rad/s)</span>
            <button
              type="button"
              onClick={() => onChange({ gyroX: 0, gyroY: 0, gyroZ: 0 }, 'Gyro offsets zeroed')}
              className="text-[11px] font-semibold text-[var(--accent-text)]"
            >
              Reset
            </button>
          </div>
          {([
            ['gyroX', 'X Axis (Pitch)'],
            ['gyroY', 'Y Axis (Roll)'],
            ['gyroZ', 'Z Axis (Yaw)'],
          ] as const).map(([axis, label]) => (
            <label key={axis} className="block text-[12px]">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">{label}</span>
                <span className="font-mono-tech font-semibold text-[var(--text-primary)]">
                  {config[axis].toFixed(2)} rad/s
                </span>
              </div>
              <input
                type="range"
                min={-10}
                max={10}
                step={0.05}
                value={config[axis]}
                onChange={(e) => onChange({ [axis]: Number(e.target.value) })}
                className="mt-1 w-full accent-[var(--accent)]"
              />
            </label>
          ))}
        </div>

        <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[13px] font-semibold text-[var(--text-primary)]">External Socket Server</div>
              <div className="text-[11px] text-[var(--text-secondary)]">Accept live CLI / Python / C++ sensor updates</div>
            </div>
            <ToggleSwitch
              label="Socket server"
              checked={config.socketServerEnabled}
              onChange={(next) => onChange({ socketServerEnabled: next })}
            />
          </div>
          {config.socketServerEnabled && (
            <label className="block text-[12px] text-[var(--text-secondary)]">
              TCP Listen Port
              <input
                type="number"
                value={config.socketPort}
                onChange={(e) => onChange({ socketPort: Number(e.target.value) })}
                className="font-mono-tech mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-[13px] text-[var(--text-primary)]"
              />
            </label>
          )}
        </div>

        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[14px] font-bold text-[var(--text-primary)]">VirtualSensor Fusion Engine</div>
              <div className="text-[11px] text-[var(--text-secondary)]">Skip override if physical hardware sensor exists</div>
            </div>
            <ToggleSwitch
              label="VirtualSensor fusion"
              checked={config.virtualSensorEnabled}
              onChange={(next) => onChange({ virtualSensorEnabled: next })}
            />
          </div>
          <label className="block pt-1 text-[12px]">
            <div className="flex justify-between">
              <span className="text-[var(--text-secondary)]">Noise Reduction Filter</span>
              <span className="font-mono-tech font-semibold text-[var(--text-primary)]">
                {Math.round(config.noiseReduction * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={config.noiseReduction}
              onChange={(e) => onChange({ noiseReduction: Number(e.target.value) })}
              className="mt-1 w-full accent-[var(--accent)]"
            />
          </label>
          <div className="divide-y divide-[var(--border-subtle)] pt-1">
            {sensorItems.map((s) => (
              <div key={s.key} className="flex items-center justify-between py-2.5">
                <div className="pr-3">
                  <div className="font-mono-tech text-[12px] font-semibold text-[var(--text-primary)]">{s.label}</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">{s.desc}</div>
                </div>
                <ToggleSwitch
                  label={s.label}
                  checked={config.emulatedSensors[s.key]}
                  onChange={(next) =>
                    onChange({
                      emulatedSensors: { ...config.emulatedSensors, [s.key]: next },
                    })
                  }
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}

/* -------- 2. HideMyEmulator (12 Detection Vectors) Sheet -------- */
export function EmulatorStealthSheet({
  open,
  onClose,
  config,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  config: EmulatorStealthConfig;
  onChange: (patch: Partial<EmulatorStealthConfig>, log?: string) => void;
}) {
  const presets: EmulatorStealthConfig['preset'][] = [
    'BlueStacks',
    'LDPlayer',
    'NoxPlayer',
    'MuMu Player',
    'MEmu Play',
    'AVD / QEMU',
  ];
  const vectors: { key: keyof EmulatorStealthConfig['vectors']; title: string; desc: string }[] = [
    { key: 'phoneNameModel', title: '1. Phone Name & Model', desc: 'Replace generic emulator strings with real models' },
    { key: 'emulatorFilesProps', title: '2. Emulator Files & QEMU Props', desc: 'Mask Goldfish/QEMU drivers, pipes & build props' },
    { key: 'sensorsArray', title: '3. Sensors Array', desc: 'Replace static or missing emulator sensor feedback' },
    { key: 'batteryDischarge', title: '4. Realistic Battery Discharge', desc: 'Avoid constant AC power & virtual battery state' },
    { key: 'touchscreenKeys', title: '5. Touchscreen & Input Devices', desc: 'Spoof hardware touchscreen & physical key names' },
    { key: 'phoneRadioTelephony', title: '6. Phone Radio & Telephony', desc: 'Populate modem version & operator manager state' },
    { key: 'cameraSpecs', title: '7. Camera Specs & Orientation', desc: 'Realistic camera count, resolutions & facing' },
    { key: 'locationNetworkSync', title: '8. Location & Network Sync', desc: 'Align GPS coordinates with carrier/Wi-Fi region' },
    { key: 'gpuDisguise', title: '9. GPU Disguise', desc: 'SwiftShader/LLVMpipe → Adreno / Mali renderer' },
    { key: 'cpuArchitecture', title: '10. CPU Architecture', desc: 'Mask QEMU/x86 indicators inside /proc/cpuinfo' },
    { key: 'rootHiding', title: '11. Root Binary Hiding', desc: 'Conceal su binaries & Magisk/KernelSU artifacts' },
    { key: 'xposedHiding', title: '12. Xposed / LSPosed Hiding', desc: 'Block framework trace scans from target apps' },
  ];

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Emulator Stealth (12 Vectors)"
      subtitle="hidemyemulator/hidemyemulator — mask BlueStacks, LDPlayer, Nox, MuMu, MEmu & AVD/QEMU as physical smartphones."
      maxWidthClass="md:max-w-[620px]"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl bg-[var(--bg-surface-subtle)] p-4">
          <div>
            <div className="text-[14px] font-bold text-[var(--text-primary)]">Enable Emulator Stealth</div>
            <div className="text-[12px] text-[var(--text-secondary)]">
              {Object.values(config.vectors).filter(Boolean).length}/12 protection vectors armed
            </div>
          </div>
          <ToggleSwitch
            label="Enable Emulator Stealth"
            checked={config.enabled}
            onChange={(next) => onChange({ enabled: next }, `Emulator Stealth -> ${next}`)}
          />
        </div>

        <div>
          <div className="mb-2 text-[12px] font-semibold text-[var(--text-secondary)]">Target Emulator Preset</div>
          <div className="flex flex-wrap gap-2">
            {presets.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onChange({ preset: p }, `Emulator preset -> ${p}`)}
                className={`rounded-xl border px-3 py-1.5 text-[12px] font-semibold ${
                  config.preset === p
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] px-4">
          {vectors.map((v) => (
            <div key={v.key} className="flex items-center justify-between gap-3 py-3">
              <div>
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">{v.title}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">{v.desc}</div>
              </div>
              <ToggleSwitch
                label={v.title}
                checked={config.vectors[v.key]}
                onChange={(next) =>
                  onChange({ vectors: { ...config.vectors, [v.key]: next } })
                }
              />
            </div>
          ))}
        </div>
      </div>
    </BottomSheet>
  );
}

/* -------- 3. Specter Integrity & Keybox Sheet -------- */
export function SpecterSheet({
  open,
  onClose,
  config,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  config: SpecterConfig;
  onChange: (patch: Partial<SpecterConfig>, log?: string) => void;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Specter Integrity & Keybox"
      subtitle="dpejoh/specter — keybox revocation checker, TEESimulator, Widevine L1, ROM prop cleaner, and scope automation."
      maxWidthClass="md:max-w-[620px]"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl bg-[var(--bg-surface-subtle)] p-4">
          <div>
            <div className="text-[14px] font-bold text-[var(--text-primary)]">Enable Specter Stack</div>
            <div className="text-[12px] text-[var(--text-secondary)]">Unified Play Integrity &amp; attestation suite</div>
          </div>
          <ToggleSwitch
            label="Enable Specter"
            checked={config.enabled}
            onChange={(next) => onChange({ enabled: next }, `Specter -> ${next}`)}
          />
        </div>

        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold text-[var(--text-primary)]">Keybox Management</span>
            <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              {config.keyboxStatus.toUpperCase()}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {([
              ['aosp', 'AOSP'],
              ['community_catalog', 'Catalog'],
              ['custom_xml', 'Custom XML'],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChange({ keyboxSource: id }, `Keybox source -> ${label}`)}
                className={`rounded-xl border py-2 text-[12px] font-semibold ${
                  config.keyboxSource === id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-[var(--text-secondary)]">Last check: {config.lastRevocationCheck}</span>
            <button
              type="button"
              onClick={() =>
                onChange(
                  {
                    keyboxStatus: 'valid',
                    lastRevocationCheck: new Date().toISOString().slice(0, 16).replace('T', ' '),
                  },
                  'Keybox revocation check passed (valid)'
                )
              }
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--bg-surface)] px-3 py-1.5 font-semibold text-[var(--accent-text)] shadow-sm"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Check Revocation
            </button>
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-[var(--text-primary)]">Auto-replace revoked keybox</span>
            <ToggleSwitch
              label="Auto-replace revoked keybox"
              checked={config.autoReplaceRevoked}
              onChange={(next) => onChange({ autoReplaceRevoked: next })}
            />
          </div>
        </div>

        <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] px-4">
          {([
            ['teeSimulatorEnabled', 'TEESimulator', 'Hardware-backed attestation simulation'],
            ['widevineL1Spoof', 'Widevine L1 Spoof', 'Preserve HD DRM playback capability'],
            ['kmInstallKeyboxHook', 'KmInstallKeybox Hook', 'Intercept Keymaster installation flow'],
            ['romFingerprintClean', 'ROM Fingerprint Cleaner', 'Strip custom ROM property prefixes'],
            ['bootloaderLockedSpoof', 'Bootloader Locked Spoof', 'Report ro.boot.flash.locked = 1'],
            ['bootHardening', 'Boot Hardening', 'Hide recovery/TWRP traces & mount info'],
            ['autoPruneBlacklist', 'Auto-Prune Blacklist', 'Drop uninstalled apps from scope'],
            ['hmaOssScopeSync', 'HMA-OSS Scope Sync', 'Sync hiding scope with installed list'],
          ] as const).map(([key, label, desc]) => (
            <div key={key} className="flex items-center justify-between gap-3 py-2.5">
              <div>
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">{label}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">{desc}</div>
              </div>
              <ToggleSwitch
                label={label}
                checked={config[key]}
                onChange={(next) => onChange({ [key]: next })}
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
            Verified Boot State
            <select
              value={config.verifiedBootState}
              onChange={(e) => onChange({ verifiedBootState: e.target.value as SpecterConfig['verifiedBootState'] })}
              className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
            >
              <option value="green">green (Locked &amp; Verified)</option>
              <option value="yellow">yellow (Custom Key)</option>
              <option value="orange">orange (Unlocked)</option>
            </select>
          </label>
          <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
            Scope Watch Mode
            <select
              value={config.scopeWatchMode}
              onChange={(e) => onChange({ scopeWatchMode: e.target.value as SpecterConfig['scopeWatchMode'] })}
              className="mt-1 h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 text-[13px] text-[var(--text-primary)]"
            >
              <option value="inotify">inotify (Low CPU)</option>
              <option value="polling">Polling</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </label>
        </div>
      </div>
    </BottomSheet>
  );
}

/* -------- 4. VPN Hide Next Sheet -------- */
export function VpnHideBody({
  config,
  onChange,
}: {
  config: VpnHideConfig;
  onChange: (patch: Partial<VpnHideConfig>, log?: string) => void;
}) {
  const [newPort, setNewPort] = useState('8080');
  const [newLabel, setNewLabel] = useState('HTTP Proxy');
  const [newProto, setNewProto] = useState<'TCP' | 'UDP' | 'BOTH'>('TCP');

  const handleAddPort = () => {
    const portNum = Number(newPort);
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) return;
    onChange(
      {
        portRules: [
          ...config.portRules,
          { id: `pr-${Date.now()}`, port: portNum, protocol: newProto, label: newLabel.trim() || `Port ${portNum}`, enabled: true },
        ],
      },
      `Added hidden port rule :${portNum}`
    );
    setNewPort('');
    setNewLabel('');
  };

  return (
    <div className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl bg-[var(--bg-surface-subtle)] p-4">
          <div>
            <div className="text-[14px] font-bold text-[var(--text-primary)]">Enable VPN Hide Next</div>
            <div className="text-[12px] text-[var(--text-secondary)]">No direct injection into banking/payment apps</div>
          </div>
          <ToggleSwitch
            label="Enable VPN Hide Next"
            checked={config.enabled}
            onChange={(next) => onChange({ enabled: next }, `VPN Hide Next -> ${next}`)}
          />
        </div>

        <div className="space-y-2">
          <div className="text-[12px] font-semibold text-[var(--text-secondary)]">Kernel / Native Backend</div>
          <div className="grid grid-cols-3 gap-2">
            {([
              ['kmod_gki2', 'kmod (GKI2)', 'kprobe/kretprobe'],
              ['kpm_legacy', 'KPM Patch', '4.9–5.4 kernels'],
              ['disabled', 'Java Only', 'Binder IPC only'],
            ] as const).map(([id, title, sub]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChange({ nativeBackend: id }, `VPN Hide backend -> ${title}`)}
                className={`rounded-2xl border p-2.5 text-left ${
                  config.nativeBackend === id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]'
                }`}
              >
                <div className="text-[12px] font-bold text-[var(--text-primary)]">{title}</div>
                <div className="text-[10px] text-[var(--text-secondary)]">{sub}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] px-4">
          {([
            ['javaBinderHook', 'Java Binder IPC (system_server)', 'Zero target-process injection'],
            ['filterNetworkCapabilities', 'Filter NetworkCapabilities', 'Strip TRANSPORT_VPN flag'],
            ['filterNetworkInfo', 'Filter NetworkInfo', 'Mask legacy VPN active state'],
            ['filterLinkProperties', 'Filter LinkProperties', 'Hide tun0/wg0 DNS & interface routes'],
            ['packageManagerHide', 'PackageManager Observer Hide', 'Conceal VPN client packages'],
            ['filterInterfaceDumps', 'Filter getifaddrs / ioctl / netlink', 'Native/Flutter/React Native bypass'],
            ['filterProcNetRoutes', 'Filter /proc/net/* Routes', 'Hide VPN routes & policy tables'],
            ['rejectSocketBind', 'Reject SO_BINDTODEVICE / IFINDEX', 'Prevent direct VPN binding probes'],
            ['sanitizeFwmark', 'Sanitize fwmark Rules', 'Clean IPv4/IPv6 socket marks'],
          ] as const).map(([key, label, desc]) => (
            <div key={key} className="flex items-center justify-between gap-3 py-2.5">
              <div>
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">{label}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">{desc}</div>
              </div>
              <ToggleSwitch
                label={label}
                checked={config[key]}
                onChange={(next) => onChange({ [key]: next })}
              />
            </div>
          ))}
        </div>

        {/* Port Rule Editor */}
        <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
          <div className="text-[13px] font-bold text-[var(--text-primary)]">Hidden Local Proxy Port Rules</div>
          <div className="flex flex-wrap gap-2">
            <input
              type="number"
              value={newPort}
              onChange={(e) => setNewPort(e.target.value)}
              placeholder="Port"
              className="font-mono-tech h-9 w-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px]"
            />
            <select
              value={newProto}
              onChange={(e) => setNewProto(e.target.value as 'TCP' | 'UDP' | 'BOTH')}
              className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
            >
              <option value="TCP">TCP</option>
              <option value="UDP">UDP</option>
              <option value="BOTH">BOTH</option>
            </select>
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Label"
              className="h-9 min-w-[110px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px]"
            />
            <button
              type="button"
              onClick={handleAddPort}
              className="inline-flex h-9 items-center gap-1 rounded-xl px-3 text-[12px] font-semibold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
          <div className="space-y-1.5">
            {config.portRules.map((rule) => (
              <div key={rule.id} className="flex items-center justify-between rounded-xl bg-[var(--bg-surface)] px-3 py-2 text-[12px]">
                <div className="flex items-center gap-2">
                  <span className="font-mono-tech font-bold text-[var(--accent-text)]">:{rule.port}</span>
                  <span className="rounded bg-[var(--bg-surface-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                    {rule.protocol}
                  </span>
                  <span className="text-[var(--text-primary)]">{rule.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <ToggleSwitch
                    label={`Toggle port ${rule.port}`}
                    checked={rule.enabled}
                    onChange={(next) =>
                      onChange({
                        portRules: config.portRules.map((r) => (r.id === rule.id ? { ...r, enabled: next } : r)),
                      })
                    }
                  />
                  <button
                    type="button"
                    onClick={() => onChange({ portRules: config.portRules.filter((r) => r.id !== rule.id) })}
                    aria-label={`Remove port ${rule.port}`}
                    className="p-1 text-[var(--text-muted)] hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
  );
}

export function VpnHideSheet({
  open,
  onClose,
  config,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  config: VpnHideConfig;
  onChange: (patch: Partial<VpnHideConfig>, log?: string) => void;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="VPN Hide Next (Binder & Kernel)"
      subtitle="soranerai/vpnhide_next — system_server Binder IPC filtering, GKI2 kmod / KPM kernel hooks & proxy port rules."
      maxWidthClass="md:max-w-[620px]"
    >
      <VpnHideBody config={config} onChange={onChange} />
    </BottomSheet>
  );
}

/* -------- 5. Proxy Engine (Magic V2Ray + sing-box + Kasumi) Sheet -------- */
export function ProxyEngineBody({
  config,
  onChange,
}: {
  config: ProxyEngineConfig;
  onChange: (patch: Partial<ProxyEngineConfig>, log?: string) => void;
}) {
  const [nodeName, setNodeName] = useState('');
  const [nodeServer, setNodeServer] = useState('');
  const [nodePort, setNodePort] = useState('443');
  const [nodeProto, setNodeProto] = useState<ProxyProtocol>('VLESS-Reality');
  const [rulePattern, setRulePattern] = useState('');
  const [ruleType, setRuleType] = useState<ProxyRoutingRule['matchType']>('domain_suffix');
  const [ruleOut, setRuleOut] = useState<ProxyRoutingRule['outbound']>('proxy');

  const handleAddNode = () => {
    if (!nodeName.trim() || !nodeServer.trim()) return;
    const id = `node-${Date.now()}`;
    onChange(
      {
        nodes: [
          ...config.nodes,
          {
            id,
            name: nodeName.trim(),
            protocol: nodeProto,
            server: nodeServer.trim(),
            port: Number(nodePort) || 443,
            region: 'CUSTOM',
            latencyMs: 65,
          },
        ],
        activeNodeId: id,
      },
      `Added proxy node ${nodeName.trim()}`
    );
    setNodeName('');
    setNodeServer('');
  };

  const handleAddRule = () => {
    if (!rulePattern.trim()) return;
    onChange(
      {
        rules: [
          ...config.rules,
          {
            id: `rr-${Date.now()}`,
            matchType: ruleType,
            pattern: rulePattern.trim(),
            outbound: ruleOut,
            enabled: true,
          },
        ],
      },
      `Added routing rule ${rulePattern.trim()} -> ${ruleOut}`
    );
    setRulePattern('');
  };

  return (
    <div className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl bg-[var(--bg-surface-subtle)] p-4">
          <div>
            <div className="text-[14px] font-bold text-[var(--text-primary)]">Enable Transparent Proxy Engine</div>
            <div className="text-[12px] text-[var(--text-secondary)]">
              {config.mode === 'root_daemon' ? 'Immortal root daemon · zero VPN icon' : 'User-space VpnService TUN'}
            </div>
          </div>
          <ToggleSwitch
            label="Enable proxy engine"
            checked={config.enabled}
            onChange={(next) => onChange({ enabled: next }, `Proxy Engine -> ${next ? 'RUNNING' : 'STOPPED'}`)}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 text-[12px] font-semibold text-[var(--text-secondary)]">Core Engine</div>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                ['xray', 'Xray'],
                ['sing-box', 'sing-box'],
                ['dual', 'Dual-Core'],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChange({ core: id })}
                  className={`rounded-xl border py-2 text-[12px] font-semibold ${
                    config.core === id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1.5 text-[12px] font-semibold text-[var(--text-secondary)]">Interception Mode</div>
            <div className="grid grid-cols-2 gap-1.5">
              {([
                ['root_daemon', 'Root Daemon'],
                ['vpn_tun', 'VpnService TUN'],
              ] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChange({ mode: id })}
                  className={`rounded-xl border py-2 text-[12px] font-semibold ${
                    config.mode === id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] px-4">
          <div className="flex items-center justify-between py-2.5 text-[13px]">
            <span>Hotspot &amp; Tethering Proxy (PREROUTING)</span>
            <ToggleSwitch
              label="Hotspot proxy"
              checked={config.hotspotTetheringProxy}
              onChange={(next) => onChange({ hotspotTetheringProxy: next })}
            />
          </div>
          <div className="flex items-center justify-between py-2.5 text-[13px]">
            <span>Dynamic Kernel Reconnect (ip monitor)</span>
            <ToggleSwitch
              label="Dynamic reconnect"
              checked={config.dynamicKernelReconnect}
              onChange={(next) => onChange({ dynamicKernelReconnect: next })}
            />
          </div>
          <div className="flex items-center justify-between py-2.5 text-[13px]">
            <span>FakeIP &amp; Private DNS Leak Block</span>
            <ToggleSwitch
              label="FakeIP"
              checked={config.fakeIpEnabled}
              onChange={(next) => onChange({ fakeIpEnabled: next, privateDnsLeakBlock: next })}
            />
          </div>
        </div>

        {/* DNS Engine */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
            DNS Protocol
            <select
              value={config.dnsProtocol}
              onChange={(e) => onChange({ dnsProtocol: e.target.value as ProxyEngineConfig['dnsProtocol'] })}
              className="mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2 text-[12px] text-[var(--text-primary)]"
            >
              {['DoH', 'DoT', 'DoQ', 'QUIC', 'UDP'].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
            Domestic DNS
            <input
              type="text"
              value={config.domesticDns}
              onChange={(e) => onChange({ domesticDns: e.target.value })}
              className="font-mono-tech mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2 text-[11px] text-[var(--text-primary)]"
            />
          </label>
          <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
            Remote DNS
            <input
              type="text"
              value={config.remoteDns}
              onChange={(e) => onChange({ remoteDns: e.target.value })}
              className="font-mono-tech mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2 text-[11px] text-[var(--text-primary)]"
            />
          </label>
        </div>

        {/* Outbound Nodes */}
        <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
          <div className="text-[13px] font-bold text-[var(--text-primary)]">Outbound Proxy Nodes</div>
          <div className="space-y-1.5">
            {config.nodes.map((n) => (
              <div
                key={n.id}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-[12px] ${
                  config.activeNodeId === n.id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-transparent bg-[var(--bg-surface)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onChange({ activeNodeId: n.id }, `Active proxy node -> ${n.name}`)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate font-semibold text-[var(--text-primary)]">{n.name}</div>
                  <div className="font-mono-tech truncate text-[10px] text-[var(--text-secondary)]">
                    {n.protocol} · {n.server}:{n.port} · {n.latencyMs}ms
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ nodes: config.nodes.filter((x) => x.id !== n.id) })}
                  className="p-1 text-[var(--text-muted)] hover:text-rose-500"
                  aria-label={`Delete node ${n.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
            <input
              type="text"
              value={nodeName}
              onChange={(e) => setNodeName(e.target.value)}
              placeholder="Name"
              className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px]"
            />
            <select
              value={nodeProto}
              onChange={(e) => setNodeProto(e.target.value as ProxyProtocol)}
              className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px]"
            >
              {['VLESS-Reality', 'VMess', 'Trojan', 'Hysteria2', 'TUIC', 'Shadowsocks', 'WireGuard', 'SSH', 'NaiveProxy'].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <input
              type="text"
              value={nodeServer}
              onChange={(e) => setNodeServer(e.target.value)}
              placeholder="host.example"
              className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px]"
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                value={nodePort}
                onChange={(e) => setNodePort(e.target.value)}
                className="font-mono-tech h-9 w-16 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px]"
              />
              <button
                type="button"
                onClick={handleAddNode}
                className="flex h-9 flex-1 items-center justify-center rounded-xl text-[12px] font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Routing Rules Matrix */}
        <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
          <div className="text-[13px] font-bold text-[var(--text-primary)]">Routing Rules Matrix</div>
          <div className="flex flex-wrap gap-2">
            <select
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value as ProxyRoutingRule['matchType'])}
              className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
            >
              <option value="domain_suffix">domain_suffix</option>
              <option value="ip_cidr">ip_cidr</option>
              <option value="port">port</option>
              <option value="package_name">package_name</option>
              <option value="wifi_ssid">wifi_ssid</option>
            </select>
            <input
              type="text"
              value={rulePattern}
              onChange={(e) => setRulePattern(e.target.value)}
              placeholder="e.g. .cn or com.bank"
              className="font-mono-tech h-9 min-w-[120px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px]"
            />
            <select
              value={ruleOut}
              onChange={(e) => setRuleOut(e.target.value as ProxyRoutingRule['outbound'])}
              className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
            >
              <option value="proxy">proxy</option>
              <option value="direct">direct</option>
              <option value="block">block</option>
            </select>
            <button
              type="button"
              onClick={handleAddRule}
              className="inline-flex h-9 items-center gap-1 rounded-xl px-3 text-[12px] font-semibold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
          <div className="space-y-1.5">
            {config.rules.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-xl bg-[var(--bg-surface)] px-3 py-2 text-[11px]">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="rounded bg-[var(--bg-surface-subtle)] px-1.5 py-0.5 font-semibold text-[var(--text-secondary)]">
                    {r.matchType}
                  </span>
                  <span className="font-mono-tech truncate font-semibold text-[var(--text-primary)]">{r.pattern}</span>
                  <span className="rounded bg-teal-500/15 px-1.5 py-0.5 font-bold uppercase text-teal-700 dark:text-teal-300">
                    {r.outbound}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onChange({ rules: config.rules.filter((x) => x.id !== r.id) })}
                  className="p-1 text-[var(--text-muted)] hover:text-rose-500"
                  aria-label={`Delete rule ${r.pattern}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
  );
}

export function ProxyEngineSheet({
  open,
  onClose,
  config,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  config: ProxyEngineConfig;
  onChange: (patch: Partial<ProxyEngineConfig>, log?: string) => void;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Proxy Engine (V2Ray · sing-box · Kasumi)"
      subtitle="Transparent root daemon (iptables/ip rule, no VPN slot) or VpnService TUN, DoH/DoT/FakeIP DNS, outbounds & routing rules."
      maxWidthClass="md:max-w-[660px]"
    >
      <ProxyEngineBody config={config} onChange={onChange} />
    </BottomSheet>
  );
}

/* -------- 6. HideMyAndroid & Guise Isolated Profiles Sheet -------- */
export function HmaPrivacySheet({
  open,
  onClose,
  config,
  devices,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  config: HmaPrivacyConfig;
  devices: DeviceProfile[];
  onChange: (patch: Partial<HmaPrivacyConfig>, log?: string) => void;
}) {
  const [newProfileName, setNewProfileName] = useState('');
  const activeProfile =
    config.profiles.find((p) => p.id === config.activeProfileId) ?? config.profiles[0];

  const updateProfile = (id: string, patch: Partial<HmaPrivacyConfig['profiles'][number]>) => {
    onChange({
      profiles: config.profiles.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    });
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="HideMyAndroid & Guise Profiles"
      subtitle="Isolated multi-account profiles, Hide My Contacts/Call Logs/Calendar/SMS, native+Java layer & virtual keyboard IDs."
      maxWidthClass="md:max-w-[620px]"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl bg-[var(--bg-surface-subtle)] p-4">
          <div>
            <div className="text-[14px] font-bold text-[var(--text-primary)]">Native + Java Layer Protection</div>
            <div className="text-[12px] text-[var(--text-secondary)]">Intercept both Android SDK &amp; C/C++ property reads</div>
          </div>
          <ToggleSwitch
            label="Native and Java protection"
            checked={config.nativeAndJavaProtection}
            onChange={(next) => onChange({ nativeAndJavaProtection: next })}
          />
        </div>

        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              placeholder="New isolated profile name..."
              className="h-9 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 text-[13px]"
            />
            <button
              type="button"
              onClick={() => {
                if (!newProfileName.trim()) return;
                const id = `profile-${Date.now()}`;
                onChange(
                  {
                    activeProfileId: id,
                    profiles: [
                      ...config.profiles,
                      {
                        id,
                        name: newProfileName.trim(),
                        deviceProfileId: devices[0]?.id ?? 'this-device',
                        proxyNodeId: '',
                        timezone: 'UTC',
                        keyboardId: 'com.google.android.inputmethod.latin',
                        appCount: 0,
                        nativeLayerEnabled: true,
                        hideContacts: true,
                        hideCallLogs: true,
                        hideCalendar: false,
                        hideSms: true,
                        maskWifiScans: true,
                        maskLanScans: true,
                      },
                    ],
                  },
                  `Created isolated profile ${newProfileName.trim()}`
                );
                setNewProfileName('');
              }}
              className="inline-flex h-9 items-center gap-1 rounded-xl px-3 text-[12px] font-semibold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="h-3.5 w-3.5" /> Create
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {config.profiles.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onChange({ activeProfileId: p.id })}
                className={`rounded-xl border px-3 py-1.5 text-[12px] font-semibold ${
                  activeProfile?.id === p.id
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {activeProfile && (
          <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                Device Identity
                <select
                  value={activeProfile.deviceProfileId}
                  onChange={(e) => updateProfile(activeProfile.id, { deviceProfileId: e.target.value })}
                  className="mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px] text-[var(--text-primary)]"
                >
                  {devices.slice(0, 12).map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </label>
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                Default Virtual Keyboard ID
                <input
                  type="text"
                  value={activeProfile.keyboardId}
                  onChange={(e) => updateProfile(activeProfile.id, { keyboardId: e.target.value })}
                  className="font-mono-tech mt-1 h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[11px] text-[var(--text-primary)]"
                />
              </label>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {([
                ['hideContacts', 'Hide My Contacts (synthetic empty)'],
                ['hideCallLogs', 'Hide Call Logs'],
                ['hideCalendar', 'Hide Calendar Events'],
                ['hideSms', 'Hide SMS Messages'],
                ['maskWifiScans', 'Mask Wi-Fi Scan Results'],
                ['maskLanScans', 'Spoof / Mask LAN Scans'],
              ] as const).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between py-2 text-[13px]">
                  <span className="text-[var(--text-primary)]">{label}</span>
                  <ToggleSwitch
                    label={label}
                    checked={activeProfile[key]}
                    onChange={(next) => updateProfile(activeProfile.id, { [key]: next })}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}

/* -------- 7. Portal & AnyDoor Environment Engine Sheet -------- */
export function PortalEnvSheet({
  open,
  onClose,
  config,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  config: PortalEnvConfig;
  onChange: (patch: Partial<PortalEnvConfig>, log?: string) => void;
}) {
  const [apSsid, setApSsid] = useState('');
  const [apBssid, setApBssid] = useState('');
  const [convLat, setConvLat] = useState('37.422065');
  const [convLng, setConvLng] = useState('-122.084090');
  const [convFrom, setConvFrom] = useState<CoordSystem>('WGS84');

  const parsedLat = Number(convLat) || 0;
  const parsedLng = Number(convLng) || 0;
  const gcj = convertCoords(parsedLat, parsedLng, convFrom, 'GCJ02');
  const bd = convertCoords(parsedLat, parsedLng, convFrom, 'BD09');
  const wgs = convertCoords(parsedLat, parsedLng, convFrom, 'WGS84');

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Portal & AnyDoor Environment Engine"
      subtitle="System-wide GPS, GNSS/NMEA constellations, cell tower base stations, fake Wi-Fi AP scans & WGS/GCJ/BD converter."
      maxWidthClass="md:max-w-[640px]"
    >
      <div className="space-y-4">
        <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] px-4">
          {([
            ['systemServerScope', 'system_server Scope', 'Global LocationManagerService interception'],
            ['phoneProcessScope', 'com.android.phone Scope', 'Block cell tower leaks system-wide'],
            ['stripMockProviderFlag', 'Strip isFromMockProvider', 'Report mock locations as hardware GPS'],
            ['persistentIndoorPush', 'Persistent Indoor Output', 'Push stable coordinates without sky view'],
            ['blockConnectedBssid', 'Block Connected Wi-Fi BSSID', 'Prevent SDK reverse-geocoding'],
            ['blockWifiScans', 'Block Nearby Wi-Fi Scans', 'Hide real surrounding routers'],
            ['blockCellLeaks', 'Block Cell Tower Identity', 'Prevent MCC/MNC/CID exposure'],
            ['blockRawGnss', 'Block Raw GNSS Feeds', 'Mask unspoofed satellite measurements'],
          ] as const).map(([key, label, desc]) => (
            <div key={key} className="flex items-center justify-between gap-3 py-2.5">
              <div>
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">{label}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">{desc}</div>
              </div>
              <ToggleSwitch
                label={label}
                checked={config[key]}
                onChange={(next) => onChange({ [key]: next })}
              />
            </div>
          ))}
        </div>

        {/* GNSS / NMEA */}
        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold text-[var(--text-primary)]">GNSS / NMEA Constellations</span>
            <ToggleSwitch
              label="GNSS spoofing"
              checked={config.gnssSpoofEnabled}
              onChange={(next) => onChange({ gnssSpoofEnabled: next })}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {([
              ['gps', 'GPS'],
              ['glonass', 'GLONASS'],
              ['galileo', 'Galileo'],
              ['beidou', 'BeiDou'],
            ] as const).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() =>
                  onChange({ constellations: { ...config.constellations, [k]: !config.constellations[k] } })
                }
                className={`rounded-xl border px-3 py-1.5 text-[12px] font-semibold ${
                  config.constellations[k]
                    ? 'border-teal-500 bg-teal-500/15 text-teal-700 dark:text-teal-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 text-[12px]">
            <label className="block">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Satellites</span>
                <span className="font-mono-tech font-semibold">{config.satelliteCount}</span>
              </div>
              <input
                type="range"
                min={4}
                max={32}
                value={config.satelliteCount}
                onChange={(e) => onChange({ satelliteCount: Number(e.target.value) })}
                className="mt-1 w-full accent-teal-500"
              />
            </label>
            <label className="block">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Avg SNR</span>
                <span className="font-mono-tech font-semibold">{config.avgSnrDbHz} dB-Hz</span>
              </div>
              <input
                type="range"
                min={15}
                max={50}
                value={config.avgSnrDbHz}
                onChange={(e) => onChange({ avgSnrDbHz: Number(e.target.value) })}
                className="mt-1 w-full accent-teal-500"
              />
            </label>
          </div>
        </div>

        {/* Cell Tower / Base Station */}
        <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold text-[var(--text-primary)]">Cell Tower / Base Station</span>
            <ToggleSwitch
              label="Cell tower spoof"
              checked={config.cellSpoofEnabled}
              onChange={(next) => onChange({ cellSpoofEnabled: next })}
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {([
              ['mcc', 'MCC'],
              ['mnc', 'MNC'],
              ['lac', 'LAC'],
              ['cid', 'CID'],
              ['pci', 'PCI'],
              ['signalDbm', 'RSSI dBm'],
            ] as const).map(([field, label]) => (
              <label key={field} className="block text-[11px] text-[var(--text-secondary)]">
                {label}
                <input
                  type="number"
                  value={config[field]}
                  onChange={(e) => onChange({ [field]: Number(e.target.value) })}
                  className="font-mono-tech mt-0.5 h-8 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px] text-[var(--text-primary)]"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Fake Wi-Fi AP Scans */}
        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
          <div className="text-[13px] font-bold text-[var(--text-primary)]">Fake Nearby Wi-Fi Access Points</div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={apSsid}
              onChange={(e) => setApSsid(e.target.value)}
              placeholder="SSID"
              className="h-9 min-w-[110px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px]"
            />
            <input
              type="text"
              value={apBssid}
              onChange={(e) => setApBssid(e.target.value)}
              placeholder="AA:BB:CC:DD:EE:FF"
              className="font-mono-tech h-9 min-w-[140px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-[12px]"
            />
            <button
              type="button"
              onClick={() => {
                if (!apSsid.trim()) return;
                onChange({
                  fakeWifiAps: [
                    ...config.fakeWifiAps,
                    {
                      id: `ap-${Date.now()}`,
                      ssid: apSsid.trim(),
                      bssid: apBssid.trim() || '02:8F:A1:C2:3D:4E',
                      rssiDbm: -64,
                      frequencyMhz: 5180,
                    },
                  ],
                });
                setApSsid('');
                setApBssid('');
              }}
              className="inline-flex h-9 items-center gap-1 rounded-xl bg-teal-600 px-3 text-[12px] font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
          <div className="space-y-1.5">
            {config.fakeWifiAps.map((ap) => (
              <div key={ap.id} className="flex items-center justify-between rounded-xl bg-[var(--bg-surface)] px-3 py-2 text-[11px]">
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">{ap.ssid}</span>
                  <span className="font-mono-tech ml-2 text-[var(--text-secondary)]">
                    {ap.bssid} · {ap.rssiDbm} dBm · {ap.frequencyMhz} MHz
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onChange({ fakeWifiAps: config.fakeWifiAps.filter((x) => x.id !== ap.id) })}
                  className="p-1 text-[var(--text-muted)] hover:text-rose-500"
                  aria-label={`Remove AP ${ap.ssid}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Coordinate System Converter */}
        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4">
          <div className="text-[13px] font-bold text-[var(--text-primary)]">WGS-84 / GCJ-02 / BD-09 Converter</div>
          <div className="grid grid-cols-3 gap-2">
            <select
              value={convFrom}
              onChange={(e) => setConvFrom(e.target.value as CoordSystem)}
              className="h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
            >
              <option value="WGS84">From WGS-84</option>
              <option value="GCJ02">From GCJ-02</option>
              <option value="BD09">From BD-09</option>
            </select>
            <input
              type="text"
              value={convLat}
              onChange={(e) => setConvLat(e.target.value)}
              aria-label="Latitude"
              className="font-mono-tech h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
            />
            <input
              type="text"
              value={convLng}
              onChange={(e) => setConvLng(e.target.value)}
              aria-label="Longitude"
              className="font-mono-tech h-9 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 text-[12px]"
            />
          </div>
          <div className="grid grid-cols-1 gap-1.5 font-mono-tech text-[11px] text-[var(--text-secondary)] sm:grid-cols-3">
            <div className="rounded-lg bg-[var(--bg-surface)] px-2.5 py-1.5">WGS-84: {wgs.lat.toFixed(5)}, {wgs.lng.toFixed(5)}</div>
            <div className="rounded-lg bg-[var(--bg-surface)] px-2.5 py-1.5">GCJ-02: {gcj.lat.toFixed(5)}, {gcj.lng.toFixed(5)}</div>
            <div className="rounded-lg bg-[var(--bg-surface)] px-2.5 py-1.5">BD-09: {bd.lat.toFixed(5)}, {bd.lng.toFixed(5)}</div>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
