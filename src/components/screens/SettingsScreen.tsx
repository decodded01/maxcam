import React from 'react';
import {
  Moon,
  Sun,
  CircleDot,
  Palette,
  Globe,
  Maximize2,
  Smartphone,
  Code2,
  Activity,
  Puzzle,
  Terminal,
  FileArchive,
  FolderCode,
  Info,
  ChevronRight,
} from 'lucide-react';
import { ACCENT_OPTIONS, LANGUAGE_OPTIONS, STYLE_OPTIONS, SYSTEM_INFO } from '../../data/presets';
import type { AppSettings, ThemeMode } from '../../types/copg';
import { SectionCard, ToggleSwitch } from '../ui/Primitives';
import { PWAInstallButton } from '../ui/PWAInstall';

interface SettingsScreenProps {
  settings: AppSettings;
  strings: Record<string, string>;
  onUpdateSettings: (patch: Partial<AppSettings>, logMessage?: string) => void;
  onOpenModePicker: () => void;
  onOpenAccentPicker: () => void;
  onOpenStylePicker: () => void;
  onOpenLanguagePicker: () => void;
  onOpenHookStatus: () => void;
  onOpenIntegrations: () => void;
  onOpenConsole: () => void;
  onExportBugReport: () => void;
  onExportAndroidStudio: () => void;
  onOpenAbout: () => void;
}

const MODE_LABELS: Record<ThemeMode, string> = {
  light: 'Light',
  black: 'Black',
  dark: 'Dark',
  system: 'System',
};

export function SettingsScreen({
  settings,
  strings,
  onUpdateSettings,
  onOpenModePicker,
  onOpenAccentPicker,
  onOpenStylePicker,
  onOpenLanguagePicker,
  onOpenHookStatus,
  onOpenIntegrations,
  onOpenConsole,
  onExportBugReport,
  onExportAndroidStudio,
  onOpenAbout,
}: SettingsScreenProps) {
  const accentLabel = ACCENT_OPTIONS.find((a) => a.id === settings.accent)?.label ?? 'Indigo';
  const styleLabel = STYLE_OPTIONS.find((s) => s.id === settings.style)?.label ?? 'Paper';
  const langLabel = LANGUAGE_OPTIONS.find((l) => l.id === settings.language)?.label ?? 'English';

  const handleToggleFullscreen = (next: boolean) => {
    onUpdateSettings({ fullscreen: next }, `Fullscreen mode -> ${next}`);
    if (next && document.documentElement.requestFullscreen && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (!next && document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <div className="space-y-5">
      <div className="px-0.5">
        <h1 className="text-[28px] font-extrabold tracking-tight text-[var(--text-primary)]">
          {strings.settings}
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Appearance */}
        <SectionCard title={strings.appearance}>
          <div className="divide-y divide-[var(--border-subtle)]">
            <button
              type="button"
              onClick={onOpenModePicker}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
            >
              <div className="flex items-center gap-3">
                {settings.themeMode === 'light' ? (
                  <Sun className="h-[18px] w-[18px] text-[var(--text-secondary)]" />
                ) : (
                  <Moon className="h-[18px] w-[18px] text-[var(--text-secondary)]" />
                )}
                <span className="text-[15px] font-medium text-[var(--text-primary)]">{strings.mode}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[14px] text-[var(--text-secondary)]">
                <span>{MODE_LABELS[settings.themeMode]}</span>
                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenAccentPicker}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
            >
              <div className="flex items-center gap-3">
                <CircleDot className="h-[18px] w-[18px] text-[var(--text-secondary)]" />
                <span className="text-[15px] font-medium text-[var(--text-primary)]">{strings.accent}</span>
              </div>
              <div className="flex items-center gap-2 text-[14px] text-[var(--text-secondary)]">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                  aria-hidden="true"
                />
                <span>{accentLabel}</span>
                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenStylePicker}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
            >
              <div className="flex items-center gap-3">
                <Palette className="h-[18px] w-[18px] text-[var(--text-secondary)]" />
                <span className="text-[15px] font-medium text-[var(--text-primary)]">{strings.style}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[14px] text-[var(--text-secondary)]">
                <span>{styleLabel}</span>
                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenLanguagePicker}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
            >
              <div className="flex items-center gap-3">
                <Globe className="h-[18px] w-[18px] text-[var(--text-secondary)]" />
                <span className="text-[15px] font-medium text-[var(--text-primary)]">{strings.language}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[14px] text-[var(--text-secondary)]">
                <span>{langLabel}</span>
                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
              </div>
            </button>

            <div className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-3">
                <Smartphone className="h-[18px] w-[18px] text-[var(--text-secondary)]" />
                <div>
                  <div className="text-[15px] font-medium text-[var(--text-primary)]">Phone Preview Frame</div>
                  <div className="text-[11px] text-[var(--text-muted)]">Center in a 412px Android handset bezel on desktop</div>
                </div>
              </div>
              <ToggleSwitch
                label="Phone Preview Frame"
                checked={Boolean(settings.phonePreviewMode)}
                onChange={(next) =>
                  onUpdateSettings({ phonePreviewMode: next }, `Phone Preview Frame -> ${next}`)
                }
              />
            </div>

            <div className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-3">
                <Maximize2 className="h-[18px] w-[18px] text-[var(--text-secondary)]" />
                <span className="text-[15px] font-medium text-[var(--text-primary)]">{strings.fullscreen}</span>
              </div>
              <ToggleSwitch
                label="Fullscreen"
                checked={settings.fullscreen}
                onChange={handleToggleFullscreen}
              />
            </div>
          </div>
        </SectionCard>

        {/* Developer */}
        <SectionCard title={strings.developer}>
          <div className="divide-y divide-[var(--border-subtle)]">
            <div className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-3">
                <Code2 className="h-[18px] w-[18px] text-[var(--text-secondary)]" />
                <span className="text-[15px] font-medium text-[var(--text-primary)]">Debug Logs</span>
              </div>
              <ToggleSwitch
                label="Debug Logs"
                checked={settings.debugLogs}
                onChange={(next) =>
                  onUpdateSettings({ debugLogs: next }, `Debug Logs ${next ? 'enabled' : 'disabled'}`)
                }
              />
            </div>

            <button
              type="button"
              onClick={onOpenHookStatus}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
            >
              <div className="flex items-center gap-3">
                <Activity className="h-[18px] w-[18px] text-[var(--text-secondary)]" />
                <span className="text-[15px] font-medium text-[var(--text-primary)]">Hook Status</span>
              </div>
              <div className="flex items-center gap-1.5 text-[14px] text-[var(--text-secondary)]">
                <span>Served spoofs</span>
                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenIntegrations}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
            >
              <div className="flex items-center gap-3">
                <Puzzle className="h-[18px] w-[18px] text-[var(--text-secondary)]" />
                <span className="text-[15px] font-medium text-[var(--text-primary)]">Integrations</span>
              </div>
              <div className="flex items-center gap-1.5 text-[14px] text-[var(--text-secondary)]">
                <span>Tools &amp; modules</span>
                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenConsole}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
            >
              <div className="flex items-center gap-3">
                <Terminal className="h-[18px] w-[18px] text-[var(--text-secondary)]" />
                <span className="text-[15px] font-medium text-[var(--text-primary)]">Open Console</span>
              </div>
              <div className="flex items-center gap-1.5 text-[14px] text-[var(--text-secondary)]">
                <span>Shell · logcat</span>
                <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
              </div>
            </button>

            <button
              type="button"
              onClick={onExportBugReport}
              className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
            >
              <div className="flex shrink-0 items-center gap-3">
                <FileArchive className="h-[18px] w-[18px] shrink-0 text-[var(--text-secondary)]" />
                <span className="whitespace-nowrap text-[15px] font-medium text-[var(--text-primary)]">Export bug report</span>
              </div>
              <div className="flex min-w-0 items-center gap-1.5 text-[14px] text-[var(--text-secondary)]">
                <span className="truncate whitespace-nowrap">Logs · config · .zip</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              </div>
            </button>
          </div>
        </SectionCard>
      </div>

      {/* About & Android Install */}
      <SectionCard title={strings.about}>
        <div className="divide-y divide-[var(--border-subtle)]">
          <div className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
            <div>
              <div className="text-[15px] font-medium text-[var(--text-primary)]">Android App (PWA)</div>
              <div className="text-[12px] text-[var(--text-secondary)]">
                Install standalone with offline caching
              </div>
            </div>
            <PWAInstallButton />
          </div>

          <button
            type="button"
            onClick={onExportAndroidStudio}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
          >
            <div className="flex items-center gap-3">
              <FolderCode className="h-[18px] w-[18px] text-[var(--accent-text)]" />
              <div>
                <div className="text-[15px] font-medium text-[var(--text-primary)]">Export Android Studio Project</div>
                <div className="text-[11px] text-[var(--text-muted)]">Kotlin + Gradle WebView APK host with Camera2 permissions</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--accent-text)]">
              <span>.zip</span>
              <ChevronRight className="h-4 w-4" />
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenAbout}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-surface-subtle)] sm:px-5"
          >
            <div className="flex items-center gap-3">
              <Info className="h-[18px] w-[18px] text-[var(--text-secondary)]" />
              <span className="text-[15px] font-medium text-[var(--text-primary)]">About MaxCam</span>
            </div>
            <div className="flex items-center gap-1.5 text-[14px] text-[var(--text-secondary)]">
              <span className="font-mono-tech text-[13px]">{SYSTEM_INFO.moduleVersion}</span>
              <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
            </div>
          </button>
        </div>
      </SectionCard>
    </div>
  );
}
