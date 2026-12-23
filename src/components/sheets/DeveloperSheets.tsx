import React, { useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  CloudUpload,
  Copy,
  Download,
  ImageDown,
  Moon,
  RefreshCw,
  RotateCcw,
  Send,
  Sun,
  Monitor,
  Contrast,
  FileArchive,
} from 'lucide-react';
import {
  ACCENT_OPTIONS,
  LANGUAGE_OPTIONS,
  NEW_CONTENT_DEVICES,
  STYLE_OPTIONS,
  SYSTEM_INFO,
} from '../../data/presets';
import type {
  AccentId,
  AppSettings,
  CardStyle,
  ConsoleLogEntry,
  IntegrationModule,
  LanguageId,
  PackageEntry,
  ThemeMode,
} from '../../types/copg';
import { countTotalSpoofs, validateBackupPayload } from '../../utils/copgLogic';
import type { BundleFilePreview } from '../../utils/zipExporter';
import { BottomSheet, ToggleSwitch } from '../ui/Primitives';

/* -------- Integrations Sheet (exact match to Video 1 & Screenshot image_dac3ea5d.png) -------- */
export function IntegrationsSheet({
  open,
  onClose,
  integrations,
  onCheckUpdate,
}: {
  open: boolean;
  onClose: () => void;
  integrations: IntegrationModule[];
  onCheckUpdate: (mod: IntegrationModule) => void;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Integrations"
      subtitle="Tools and modules COPG works with. Status is read live from your device."
    >
      <div className="space-y-3">
        {integrations.map((mod) => (
          <div
            key={mod.id}
            className="flex items-start justify-between gap-3 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/55 p-4"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[16px] font-bold text-[var(--text-primary)]">{mod.name}</span>
                <span className="font-mono-tech text-[12px] text-[var(--text-muted)]">{mod.version}</span>
                <span
                  className="rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  {mod.role}
                </span>
              </div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                {mod.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onCheckUpdate(mod)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold whitespace-nowrap ${
                mod.status === 'active'
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  mod.status === 'active' ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
                aria-hidden="true"
              />
              {mod.status === 'active' ? 'Active' : 'Update needed'}
            </button>
          </div>
        ))}
      </div>
    </BottomSheet>
  );
}

/* -------- Console Sheet (exact match to Video 1 frames 00:18–00:19) -------- */
export function ConsoleSheet({
  open,
  onClose,
  logs,
  onRunCommand,
  onClearLogs,
  onSaveLogs,
  onToast,
}: {
  open: boolean;
  onClose: () => void;
  logs: ConsoleLogEntry[];
  onRunCommand: (cmd: string) => void;
  onClearLogs: () => void;
  onSaveLogs: () => void;
  onToast: (msg: string) => void;
}) {
  const [command, setCommand] = useState('');
  const [logcatFilter, setLogcatFilter] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs.length, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!command.trim()) return;
    onRunCommand(command);
    setCommand('');
  };

  const handleCopy = () => {
    const text = logs.map((l) => `${l.time} ${l.message}`).join('\n');
    navigator.clipboard?.writeText(text).catch(() => {});
    onToast('Console logs copied');
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Console"
      maxWidthClass="md:max-w-[680px]"
      bodyClassName="flex flex-col px-5 pb-3"
      footer={
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <div className="flex h-11 flex-1 items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3.5">
            <span className="font-mono-tech text-[14px] font-bold" style={{ color: 'var(--accent-text)' }}>
              $
            </span>
            <input
              type="text"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="Type a shell command.."
              aria-label="Shell command"
              className="font-mono-tech w-full bg-transparent text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            aria-label="Run command"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      }
    >
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setLogcatFilter((v) => !v)}
          className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-[12px] font-semibold ${
            logcatFilter
              ? 'border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]'
              : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${logcatFilter ? 'bg-emerald-500' : 'bg-slate-400'}`} />
          Logcat
        </button>
        <button
          type="button"
          onClick={onClearLogs}
          className="h-8 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 text-[12px] font-semibold text-[var(--text-primary)] hover:opacity-85"
        >
          Clear
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-8 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 text-[12px] font-semibold text-[var(--text-primary)] hover:opacity-85"
        >
          <Copy className="h-3 w-3" />
          Copy
        </button>
        <button
          type="button"
          onClick={onSaveLogs}
          className="inline-flex h-8 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 text-[12px] font-semibold text-[var(--text-primary)] hover:opacity-85"
        >
          <Download className="h-3 w-3" />
          Save .zip
        </button>
      </div>

      <div className="font-mono-tech min-h-[280px] flex-1 space-y-1.5 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/70 p-3.5 text-[12px] leading-relaxed">
        {logs.length === 0 ? (
          <div className="text-[var(--text-muted)]">Console cleared. Try typing &quot;help&quot; or &quot;status&quot;.</div>
        ) : (
          logs.map((entry) => (
            <div key={entry.id} className="flex items-start gap-2.5 break-words">
              <span className="shrink-0 text-[var(--text-muted)]">{entry.time}</span>
              <span
                className={
                  entry.level === 'info'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : entry.level === 'cmd'
                      ? 'font-semibold text-[var(--accent-text)]'
                      : entry.level === 'warn'
                        ? 'text-amber-700 dark:text-amber-300'
                        : entry.level === 'error'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-[var(--text-primary)]'
                }
              >
                {entry.message}
              </span>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>
    </BottomSheet>
  );
}

/* -------- Backup & Sync Sheet (exact match to Screenshot image_64e082aa.png) -------- */
export function BackupSyncSheet({
  open,
  onClose,
  lastSyncAt,
  onSyncGitHub,
  onRefreshIcons,
  onExportBackup,
  onImportBackup,
}: {
  open: boolean;
  onClose: () => void;
  lastSyncAt: string;
  onSyncGitHub: () => void;
  onRefreshIcons: () => void;
  onExportBackup: () => void;
  onImportBackup: (raw: string) => void;
}) {
  const [importOpen, setImportOpen] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [error, setError] = useState('');

  const handleRestore = () => {
    const check = validateBackupPayload(jsonText);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setError('');
    onImportBackup(jsonText);
    setJsonText('');
    setImportOpen(false);
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((txt) => setJsonText(txt)).catch(() => {});
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Backup & Sync"
      subtitle="Back up your devices & packages, restore a previous backup, or sync the latest config from GitHub."
    >
      <div className="space-y-3">
        <button
          type="button"
          onClick={onSyncGitHub}
          className="flex w-full items-center justify-between gap-3 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/55 p-4 text-left transition-colors hover:bg-[var(--bg-surface-subtle)]"
        >
          <div className="flex items-center gap-3.5">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <RefreshCw className="h-[18px] w-[18px]" />
            </span>
            <div>
              <div className="text-[15px] font-semibold text-[var(--text-primary)]">Sync from GitHub</div>
              <div className="text-[12px] text-[var(--text-secondary)]">
                Fetch the latest config · Last: {lastSyncAt}
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
        </button>

        <button
          type="button"
          onClick={onRefreshIcons}
          className="flex w-full items-center justify-between gap-3 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/55 p-4 text-left transition-colors hover:bg-[var(--bg-surface-subtle)]"
        >
          <div className="flex items-center gap-3.5">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <ImageDown className="h-[18px] w-[18px]" />
            </span>
            <div>
              <div className="text-[15px] font-semibold text-[var(--text-primary)]">Refresh App Icons</div>
              <div className="text-[12px] text-[var(--text-secondary)]">Re-download package icons</div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
        </button>

        <button
          type="button"
          onClick={onExportBackup}
          className="flex w-full items-center justify-between gap-3 rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/55 p-4 text-left transition-colors hover:bg-[var(--bg-surface-subtle)]"
        >
          <div className="flex items-center gap-3.5">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              <CloudUpload className="h-[18px] w-[18px]" />
            </span>
            <div>
              <div className="text-[15px] font-semibold text-[var(--text-primary)]">Export backup</div>
              <div className="text-[12px] text-[var(--text-secondary)]">Save current data to Downloads</div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
        </button>

        <div className="overflow-hidden rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/55">
          <button
            type="button"
            onClick={() => setImportOpen((v) => !v)}
            className="flex w-full items-center justify-between gap-3 p-4 text-left"
          >
            <div className="flex items-center gap-3.5">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <Download className="h-[18px] w-[18px]" />
              </span>
              <div>
                <div className="text-[15px] font-semibold text-[var(--text-primary)]">Import &amp; restore</div>
                <div className="text-[12px] text-[var(--text-secondary)]">Restore data from a backup</div>
              </div>
            </div>
            <ChevronDown className={`h-4 w-4 text-[var(--text-muted)] transition-transform ${importOpen ? 'rotate-180' : ''}`} />
          </button>

          {importOpen && (
            <div className="space-y-3 border-t border-[var(--border-subtle)] px-4 pb-4 pt-3">
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFile}
                className="block w-full text-[12px] text-[var(--text-secondary)] file:mr-3 file:rounded-xl file:border-0 file:bg-[var(--bg-surface)] file:px-3 file:py-1.5 file:text-[12px] file:font-semibold file:text-[var(--text-primary)]"
              />
              <textarea
                rows={4}
                value={jsonText}
                onChange={(e) => {
                  setJsonText(e.target.value);
                  setError('');
                }}
                placeholder='Paste COPG backup JSON here...'
                className="font-mono-tech w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-[12px]"
              />
              {error && <p className="text-[12px] font-medium text-rose-500">{error}</p>}
              <button
                type="button"
                onClick={handleRestore}
                className="h-10 w-full rounded-xl text-[13px] font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                Restore Backup
              </button>
            </div>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}

/* -------- Hook Status Sheet -------- */
export function HookStatusSheet({
  open,
  onClose,
  packages,
  deviceNameById,
}: {
  open: boolean;
  onClose: () => void;
  packages: PackageEntry[];
  deviceNameById: Record<string, string>;
}) {
  const activePkgs = packages.filter((p) => countTotalSpoofs(p.spoof) > 0 || p.deviceProfileId !== 'this-device');
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Hook Status"
      subtitle={`Served spoofs across ${activePkgs.length} active packages.`}
    >
      <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)]">
        {activePkgs.slice(0, 30).map((pkg) => (
          <div key={pkg.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <div className="truncate text-[14px] font-semibold text-[var(--text-primary)]">{pkg.displayName}</div>
              <div className="font-mono-tech truncate text-[11px] text-[var(--text-muted)]">
                {pkg.packageName} · {deviceNameById[pkg.deviceProfileId] ?? 'This Device'}
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              {countTotalSpoofs(pkg.spoof)} hooks
            </span>
          </div>
        ))}
      </div>
    </BottomSheet>
  );
}

/* -------- Appearance Pickers (Mode, Accent, Style, Language) -------- */
export function ModePickerSheet({
  open,
  onClose,
  value,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  value: ThemeMode;
  onSelect: (mode: ThemeMode) => void;
}) {
  const options: { id: ThemeMode; label: string; desc: string; icon: React.ReactNode }[] = [
    { id: 'light', label: 'Light', desc: 'Crisp white Paper look matching the original UI', icon: <Sun className="h-5 w-5" /> },
    { id: 'black', label: 'Black (OLED)', desc: 'Pure #000000 black surfaces with crisp contrast', icon: <Contrast className="h-5 w-5" /> },
    { id: 'dark', label: 'Dark (Slate)', desc: 'Deep midnight charcoal theme', icon: <Moon className="h-5 w-5" /> },
    { id: 'system', label: 'System', desc: 'Automatically match your device appearance', icon: <Monitor className="h-5 w-5" /> },
  ];
  return (
    <BottomSheet open={open} onClose={onClose} title="Appearance Mode">
      <div className="space-y-2">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              onSelect(opt.id);
              onClose();
            }}
            className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors ${
              value === opt.id
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/55'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="text-[var(--accent-text)]">{opt.icon}</span>
              <div>
                <div className="text-[15px] font-semibold text-[var(--text-primary)]">{opt.label}</div>
                <div className="text-[12px] text-[var(--text-secondary)]">{opt.desc}</div>
              </div>
            </div>
            {value === opt.id && <Check className="h-5 w-5 text-[var(--accent-text)]" />}
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}

export function AccentPickerSheet({
  open,
  onClose,
  value,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  value: AccentId;
  onSelect: (id: AccentId) => void;
}) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Accent Color">
      <div className="grid grid-cols-2 gap-2.5">
        {ACCENT_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              onSelect(opt.id);
              onClose();
            }}
            className={`flex items-center justify-between rounded-2xl border px-4 py-3.5 text-left ${
              value === opt.id
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/55'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="h-5 w-5 rounded-full shadow-sm" style={{ backgroundColor: opt.swatch }} />
              <span className="text-[14px] font-semibold text-[var(--text-primary)]">{opt.label}</span>
            </div>
            {value === opt.id && <Check className="h-4 w-4 text-[var(--accent-text)]" />}
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}

export function StylePickerSheet({
  open,
  onClose,
  value,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  value: CardStyle;
  onSelect: (id: CardStyle) => void;
}) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Surface Style">
      <div className="space-y-2">
        {STYLE_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              onSelect(opt.id);
              onClose();
            }}
            className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left ${
              value === opt.id
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/55'
            }`}
          >
            <div>
              <div className="text-[15px] font-semibold text-[var(--text-primary)]">{opt.label}</div>
              <div className="text-[12px] text-[var(--text-secondary)]">{opt.description}</div>
            </div>
            {value === opt.id && <Check className="h-5 w-5 text-[var(--accent-text)]" />}
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}

export function LanguagePickerSheet({
  open,
  onClose,
  value,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  value: LanguageId;
  onSelect: (id: LanguageId) => void;
}) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Language">
      <div className="space-y-2">
        {LANGUAGE_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              onSelect(opt.id);
              onClose();
            }}
            className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3.5 text-left ${
              value === opt.id
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/55'
            }`}
          >
            <div>
              <div className="text-[14px] font-semibold text-[var(--text-primary)]">{opt.label}</div>
              <div className="text-[12px] text-[var(--text-secondary)]">{opt.native}</div>
            </div>
            {value === opt.id && <Check className="h-4 w-4 text-[var(--accent-text)]" />}
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}

/* -------- What's New Sheet (COPG Next update banner) -------- */
export function WhatsNewSheet({
  open,
  onClose,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  onApply: () => void;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="New content available"
      subtitle="4 devices · 3 photos · 1 CPU preset added to the COPG Next catalog."
      footer={
        <button
          type="button"
          onClick={onApply}
          className="h-11 w-full rounded-2xl text-[14px] font-semibold text-white"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          Add 4 New Devices to Library
        </button>
      }
    >
      <div className="space-y-2.5">
        {NEW_CONTENT_DEVICES.map((d) => (
          <div key={d.id} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/60 p-3.5">
            <div className="text-[14px] font-bold text-[var(--text-primary)]">{d.name}</div>
            <div className="font-mono-tech mt-0.5 text-[12px] text-[var(--text-secondary)]">
              {d.model} · {d.cpu} · {d.gpu} · {d.maxFps}Hz
            </div>
          </div>
        ))}
      </div>
    </BottomSheet>
  );
}

/* -------- About Sheet -------- */
export function AboutSheet({
  open,
  onClose,
  onResetDemoData,
}: {
  open: boolean;
  onClose: () => void;
  onResetDemoData: () => void;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="About COPG"
      subtitle={`${SYSTEM_INFO.moduleVersion} · Unified COPG + COPG Next + SetLoc Privacy Suite`}
    >
      <div className="space-y-4 text-[14px] leading-relaxed text-[var(--text-secondary)]">
        <p>
          Combines per-app device, CPU, GPU, prop, SSAID, and hardware spoofing with global <span className="font-mono-tech text-[12px] text-[var(--text-primary)]">system_server</span> hooks, package installer patches, concurrent microphone capture, mock GPS route simulation, and kernel-level app/path hiding.
        </p>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4 text-[13px]">
          <div className="font-semibold text-[var(--text-primary)]">Included Capabilities</div>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>30 flagship &amp; gaming device profiles (+4 updatable)</li>
            <li>78 pre-configured game, finance, utility, and detector packages</li>
            <li>Light (Paper) &amp; pure OLED Black / Dark appearance modes</li>
            <li>7 system_server Install Patches &amp; global hooks</li>
            <li>Integrated SetLoc route spoofer &amp; per-app privacy hiding</li>
          </ul>
        </div>
        <button
          type="button"
          onClick={onResetDemoData}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-[13px] font-semibold text-rose-600 dark:text-rose-300"
        >
          <RotateCcw className="h-4 w-4" />
          Reset All Local Data to Defaults
        </button>
      </div>
    </BottomSheet>
  );
}

/* -------- Bug Report ZIP Archive Sheet -------- */
export function BugReportSheet({
  open,
  onClose,
  files,
  isExporting,
  onDownloadZip,
}: {
  open: boolean;
  onClose: () => void;
  files: BundleFilePreview[];
  isExporting: boolean;
  onDownloadZip: () => void;
}) {
  const totalBytes = files.reduce((sum, f) => sum + f.sizeBytes, 0);
  const formatSize = (bytes: number) =>
    bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Export Bug Report (.zip)"
      subtitle="Bundles console logs, device info, battery spoof overrides, global hooks, and module config into one compressed ZIP archive."
      footer={
        <button
          type="button"
          disabled={isExporting}
          onClick={onDownloadZip}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl text-[14px] font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <FileArchive className="h-4 w-4" />
          <span>{isExporting ? 'Building ZIP Archive...' : `Download ZIP Bundle (${formatSize(totalBytes)})`}</span>
        </button>
      }
    >
      <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]/40">
        {files.map((file) => (
          <div key={file.path} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <div className="font-mono-tech truncate text-[12px] font-semibold text-[var(--text-primary)]">
                {file.path}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">{file.description}</div>
            </div>
            <span className="font-mono-tech shrink-0 text-[11px] text-[var(--text-muted)]">
              {formatSize(file.sizeBytes)}
            </span>
          </div>
        ))}
      </div>
    </BottomSheet>
  );
}
