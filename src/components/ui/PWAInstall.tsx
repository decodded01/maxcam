import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';
import { BottomSheet } from './Primitives';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={handleClick}
          className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-[13px] font-semibold transition-colors hover:opacity-90"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-text)' }}
        >
          <Download className="h-4 w-4 shrink-0" />
          <span className="truncate">Install Android App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-2xl px-4 text-[13px] font-semibold text-white shadow-sm transition-opacity hover:opacity-95 whitespace-nowrap"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Smartphone className="h-4 w-4" />
          <span>{isInstallable ? 'Install App' : 'Install on Android'}</span>
        </button>
      )}

      <BottomSheet
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title={isIOS ? 'Install on iPhone / iPad' : 'Install as Android App'}
        subtitle={
          isIOS
            ? 'Add COPG to your Home Screen for fullscreen standalone use.'
            : 'COPG is configured as an installable Android Progressive Web App with offline caching.'
        }
      >
        <div className="space-y-4 text-[14px] leading-relaxed text-[var(--text-secondary)]">
          {isIOS ? (
            <ol className="list-decimal space-y-2 pl-5">
              <li>Tap the <strong className="text-[var(--text-primary)]">Share</strong> button in Safari&apos;s toolbar.</li>
              <li>Scroll down and tap <strong className="text-[var(--text-primary)]">Add to Home Screen</strong>.</li>
              <li>Tap <strong className="text-[var(--text-primary)]">Add</strong> to launch COPG standalone.</li>
            </ol>
          ) : (
            <ol className="list-decimal space-y-2 pl-5">
              <li>Open this app URL in <strong className="text-[var(--text-primary)]">Chrome</strong> on your Android phone.</li>
              <li>Tap the <strong className="text-[var(--text-primary)]">⋮ menu</strong> in the top-right corner.</li>
              <li>Tap <strong className="text-[var(--text-primary)]">Add to Home screen</strong> or <strong className="text-[var(--text-primary)]">Install app</strong>.</li>
              <li>{isAndroid ? 'Android will add the COPG icon directly to your app drawer with standalone fullscreen support.' : 'It launches like a native Android app with offline support and zero browser bars.'}</li>
            </ol>
          )}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3.5 text-[12px]">
            <div className="font-semibold text-[var(--text-primary)]">Need a signed native .APK?</div>
            <p className="mt-1">
              This workspace cannot run Gradle/Android SDK directly to compile a binary `.apk`, but you can wrap the built app with Capacitor (`npx cap add android`) or TWA / Bubblewrap on your computer using the included web manifest and icons.
            </p>
          </div>
        </div>
      </BottomSheet>
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div
      role="status"
      className="fixed bottom-24 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500 px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-lg lg:bottom-6"
    >
      <WifiOff className="h-3.5 w-3.5" />
      <span>Offline Mode — cached data active</span>
    </div>
  );
}
