import React, { useState } from 'react';
import { AlertTriangle, Check, Copy, RefreshCw } from 'lucide-react';
import type { GlobalHooksState } from '../../types/copg';
import { generateLuhnImei, generateRandomMac, generateUuid, isValidImei, isValidMac } from '../../utils/copgLogic';
import { BottomSheet, ToggleSwitch } from '../ui/Primitives';

interface InstallPatchesSheetProps {
  open: boolean;
  onClose: () => void;
  hooks: GlobalHooksState;
  onTogglePatch: (id: string, next: boolean) => void;
  onEnableSystemServer: () => void;
}

export function InstallPatchesSheet({
  open,
  onClose,
  hooks,
  onTogglePatch,
  onEnableSystemServer,
}: InstallPatchesSheetProps) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Install Patches"
      subtitle="Patch Android's package installer (inside system_server) so you can install modified, re-signed or downgraded APKs. Device-wide, applied at install time — nothing runs inside your apps."
    >
      <div className="space-y-4">
        {!hooks.systemServerSpoofs && (
          <div className="flex flex-col gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-[13px] text-amber-800 dark:border-rose-500/30 dark:bg-rose-950/50 dark:text-rose-200">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-rose-400" />
              <span>
                Turn on &quot;System-Server Spoofs&quot; below and reboot once before these take effect.
              </span>
            </div>
            <button
              type="button"
              onClick={onEnableSystemServer}
              className="self-start rounded-lg px-3 py-1 text-[12px] font-semibold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Enable System-Server Spoofs
            </button>
          </div>
        )}

        <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          {hooks.installPatches.map((patch) => (
            <div key={patch.id} className="flex items-start justify-between gap-4 px-4 py-3.5">
              <div className="min-w-0">
                <div className="text-[15px] font-semibold text-[var(--text-primary)]">
                  {patch.title}
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                  {patch.description}
                </p>
              </div>
              <div className="pt-1">
                <ToggleSwitch
                  label={patch.title}
                  checked={patch.enabled}
                  onChange={(next) => onTogglePatch(patch.id, next)}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </BottomSheet>
  );
}

interface GlobalImeiSheetProps {
  open: boolean;
  onClose: () => void;
  hooks: GlobalHooksState;
  onUpdate: (patch: Partial<GlobalHooksState>, msg: string) => void;
}

export function GlobalImeiSheet({ open, onClose, hooks, onUpdate }: GlobalImeiSheetProps) {
  const [imei1, setImei1] = useState(hooks.globalImei1);
  const [imei2, setImei2] = useState(hooks.globalImei2);
  const [enabled, setEnabled] = useState(hooks.globalImeiEnabled);

  React.useEffect(() => {
    if (open) {
      setImei1(hooks.globalImei1);
      setImei2(hooks.globalImei2);
      setEnabled(hooks.globalImeiEnabled);
    }
  }, [open, hooks.globalImei1, hooks.globalImei2, hooks.globalImeiEnabled]);

  const valid1 = isValidImei(imei1);
  const valid2 = isValidImei(imei2);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Global IMEI"
      subtitle="Spoof device-wide dual-SIM IMEI values served by TelephonyManager. Use Luhn-valid 15-digit numbers."
      footer={
        <button
          type="button"
          onClick={() => {
            onUpdate(
              { globalImeiEnabled: enabled, globalImei1: imei1, globalImei2: imei2 },
              `Global IMEI ${enabled ? `set to ${imei1}` : 'turned off'}`
            );
            onClose();
          }}
          className="h-11 w-full rounded-2xl text-[14px] font-semibold text-white"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          Save Global IMEI
        </button>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl bg-[var(--bg-surface-subtle)] p-4">
          <span className="text-[14px] font-semibold text-[var(--text-primary)]">Enable Global IMEI Spoof</span>
          <ToggleSwitch label="Enable Global IMEI" checked={enabled} onChange={setEnabled} />
        </div>

        <div className="space-y-3">
          <div>
            <div className="mb-1 flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[var(--text-secondary)]">SIM Slot 1 (IMEI 1)</span>
              <span className={valid1 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}>
                {valid1 ? 'Valid Luhn' : 'Invalid checksum'}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={imei1}
                onChange={(e) => setImei1(e.target.value.replace(/\D/g, '').slice(0, 15))}
                className="font-mono-tech h-11 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 text-[14px]"
              />
              <button
                type="button"
                onClick={() => setImei1(generateLuhnImei())}
                aria-label="Generate IMEI 1"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[var(--text-secondary)]">SIM Slot 2 (IMEI 2)</span>
              <span className={valid2 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}>
                {valid2 ? 'Valid Luhn' : 'Invalid checksum'}
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={imei2}
                onChange={(e) => setImei2(e.target.value.replace(/\D/g, '').slice(0, 15))}
                className="font-mono-tech h-11 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 text-[14px]"
              />
              <button
                type="button"
                onClick={() => setImei2(generateLuhnImei())}
                aria-label="Generate IMEI 2"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}

interface WifiMacSheetProps {
  open: boolean;
  onClose: () => void;
  hooks: GlobalHooksState;
  onUpdate: (patch: Partial<GlobalHooksState>, msg: string) => void;
}

const VENDOR_OUIS = [
  { label: 'Random (LAA)', oui: '' },
  { label: 'Google Pixel', oui: '3C:28:6D' },
  { label: 'Samsung', oui: 'D0:17:6A' },
  { label: 'Xiaomi', oui: '28:6C:07' },
  { label: 'Apple', oui: 'A4:83:E7' },
];

export function WifiMacSheet({ open, onClose, hooks, onUpdate }: WifiMacSheetProps) {
  const [enabled, setEnabled] = useState(hooks.wifiMacEnabled);
  const [mac, setMac] = useState(hooks.wifiMacAddress);
  const [randomBoot, setRandomBoot] = useState(hooks.wifiMacRandomPerBoot);
  const [maskBssid, setMaskBssid] = useState(hooks.wifiBssidMask);

  React.useEffect(() => {
    if (open) {
      setEnabled(hooks.wifiMacEnabled);
      setMac(hooks.wifiMacAddress);
      setRandomBoot(hooks.wifiMacRandomPerBoot);
      setMaskBssid(hooks.wifiBssidMask);
    }
  }, [open, hooks.wifiMacEnabled, hooks.wifiMacAddress, hooks.wifiMacRandomPerBoot, hooks.wifiBssidMask]);

  const valid = isValidMac(mac);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="WiFi MAC Control"
      subtitle="Control the WiFi hardware address reported by NetworkInterface and WifiInfo across all apps."
      footer={
        <button
          type="button"
          onClick={() => {
            onUpdate(
              {
                wifiMacEnabled: enabled,
                wifiMacAddress: mac.toUpperCase(),
                wifiMacRandomPerBoot: randomBoot,
                wifiBssidMask: maskBssid,
              },
              `WiFi MAC Control ${enabled ? `set to ${mac.toUpperCase()}` : 'turned off'}`
            );
            onClose();
          }}
          className="h-11 w-full rounded-2xl text-[14px] font-semibold text-white"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          Apply WiFi MAC
        </button>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl bg-[var(--bg-surface-subtle)] p-4">
          <span className="text-[14px] font-semibold text-[var(--text-primary)]">Enable WiFi MAC Spoof</span>
          <ToggleSwitch label="Enable WiFi MAC Spoof" checked={enabled} onChange={setEnabled} />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-[12px]">
            <span className="font-semibold text-[var(--text-secondary)]">MAC Address</span>
            <span className={valid ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}>
              {valid ? 'Valid format' : 'Use XX:XX:XX:XX:XX:XX'}
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={mac}
              onChange={(e) => setMac(e.target.value)}
              className="font-mono-tech h-11 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 text-[14px]"
            />
            <button
              type="button"
              onClick={() => setMac(generateRandomMac())}
              aria-label="Randomize MAC"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {VENDOR_OUIS.map((v) => (
            <button
              key={v.label}
              type="button"
              onClick={() => setMac(generateRandomMac(v.oui || undefined))}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              {v.label}
            </button>
          ))}
        </div>

        <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)]">
          <div className="flex items-center justify-between px-4 py-3">
            <div>
              <div className="text-[14px] font-medium text-[var(--text-primary)]">Randomize on each reboot</div>
              <div className="text-[12px] text-[var(--text-muted)]">Fresh locally administered address per boot</div>
            </div>
            <ToggleSwitch label="Randomize on reboot" checked={randomBoot} onChange={setRandomBoot} />
          </div>
          <div className="flex items-center justify-between px-4 py-3">
            <div>
              <div className="text-[14px] font-medium text-[var(--text-primary)]">Mask router BSSID</div>
              <div className="text-[12px] text-[var(--text-muted)]">Prevents WiFi-based location tracking</div>
            </div>
            <ToggleSwitch label="Mask router BSSID" checked={maskBssid} onChange={setMaskBssid} />
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}

interface AdvertisingIdSheetProps {
  open: boolean;
  onClose: () => void;
  hooks: GlobalHooksState;
  onUpdate: (patch: Partial<GlobalHooksState>, msg: string) => void;
  onToast: (msg: string) => void;
}

export function AdvertisingIdSheet({ open, onClose, hooks, onUpdate, onToast }: AdvertisingIdSheetProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(hooks.limitAdTracking ? '00000000-0000-0000-0000-000000000000' : hooks.advertisingId).catch(() => {});
    setCopied(true);
    onToast('Advertising ID copied');
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Advertising ID"
      subtitle="Manage the Google Advertising ID (GAID) served to apps and ad SDKs globally."
    >
      <div className="space-y-4">
        <div className="rounded-2xl bg-[var(--bg-surface-subtle)] p-4">
          <div className="text-[12px] font-medium text-[var(--text-secondary)]">Current UUID</div>
          <div className="font-mono-tech mt-1 break-all text-[14px] font-semibold text-[var(--text-primary)]">
            {hooks.limitAdTracking ? '00000000-0000-0000-0000-000000000000' : hooks.advertisingId}
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-[13px] font-semibold text-[var(--text-primary)]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdate({ advertisingId: generateUuid(), limitAdTracking: false }, 'Advertising ID rotated')}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reset ID</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] px-4 py-3.5">
          <div>
            <div className="text-[14px] font-semibold text-[var(--text-primary)]">Zero out Advertising ID</div>
            <div className="text-[12px] text-[var(--text-secondary)]">Opt out of personalized ad tracking globally</div>
          </div>
          <ToggleSwitch
            label="Zero out Advertising ID"
            checked={hooks.limitAdTracking}
            onChange={(next) => onUpdate({ limitAdTracking: next }, `Limit ad tracking -> ${next}`)}
          />
        </div>
      </div>
    </BottomSheet>
  );
}

export function AudioInfoSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Record Internal Audio"
      subtitle="Overrides Android AudioPlaybackCapture restrictions inside system_server."
    >
      <div className="space-y-3 text-[14px] leading-relaxed text-[var(--text-secondary)]">
        <p>
          Many games, streaming apps, and communication apps declare <span className="font-mono-tech text-[12px] text-[var(--text-primary)]">ALLOW_CAPTURE_BY_NONE</span> to block screen recorders from capturing internal audio.
        </p>
        <p>
          When enabled alongside <strong className="text-[var(--text-primary)]">Concurrent Mic</strong>, you can simultaneously record in-game audio and voice chat without muting either stream.
        </p>
      </div>
    </BottomSheet>
  );
}
