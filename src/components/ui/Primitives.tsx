import React, { useEffect } from 'react';
import { X, AlertTriangle, Lock } from 'lucide-react';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}

export function ToggleSwitch({ checked, onChange, label, disabled }: ToggleSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={`relative inline-flex h-[28px] w-[48px] shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-surface)] ${
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
      }`}
      style={{
        backgroundColor: checked ? 'var(--accent)' : 'var(--toggle-off)',
      }}
    >
      <span
        className={`inline-block h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${
          checked ? 'translate-x-[23px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  );
}

interface SectionCardProps {
  title?: string;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function SectionCard({ title, rightSlot, children, className = '' }: SectionCardProps) {
  return (
    <section className={className}>
      {(title || rightSlot) && (
        <div className="mb-2.5 flex items-center justify-between px-1">
          {title && (
            <h2 className="text-[13px] font-semibold text-[var(--text-secondary)]">
              {title}
            </h2>
          )}
          {rightSlot}
        </div>
      )}
      <div className="copg-card overflow-hidden rounded-[22px] transition-colors duration-200">
        {children}
      </div>
    </section>
  );
}

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  bodyClassName?: string;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'md:max-w-[540px]',
  bodyClassName = 'px-5 pb-6',
}: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="animate-fade fixed inset-0 bg-black/45 backdrop-blur-[4px] dark:bg-black/75"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`animate-sheet relative z-10 flex max-h-[90vh] w-full flex-col overflow-hidden rounded-t-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl md:max-h-[86vh] md:rounded-[28px] ${maxWidthClass}`}
      >
        {/* Drag handle for mobile */}
        <div className="flex justify-center pt-2.5 md:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
        </div>

        <div className="flex shrink-0 items-start justify-between gap-4 px-5 pb-3 pt-4">
          <div className="min-w-0">
            <h3 className="text-[19px] font-bold tracking-tight text-[var(--text-primary)]">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className={`flex-1 overflow-y-auto ${bodyClassName}`}>
          {children}
        </div>

        {footer && (
          <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function WarningTriangle({ title = 'May trigger detection in some apps' }: { title?: string }) {
  return (
    <span
      title={title}
      aria-label={title}
      className="inline-flex shrink-0 items-center text-rose-500 dark:text-rose-400"
    >
      <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2.2} />
    </span>
  );
}

export function AppIconBadge({
  bg,
  label,
  size = 'md',
}: {
  bg: string;
  label: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizeClass =
    size === 'sm'
      ? 'h-9 w-9 rounded-[10px] text-[11px]'
      : size === 'lg'
        ? 'h-12 w-12 rounded-[14px] text-[14px]'
        : 'h-11 w-11 rounded-[12px] text-[13px]';
  const isLight = bg.toLowerCase() === '#f5c518' || bg.toLowerCase() === '#facc15' || bg.toLowerCase() === '#eab308';
  return (
    <div
      className={`flex shrink-0 items-center justify-center font-bold tracking-tight shadow-sm ${sizeClass} ${
        isLight ? 'text-slate-900' : 'text-white'
      }`}
      style={{
        background: `linear-gradient(145deg, ${bg} 0%, color-mix(in srgb, ${bg} 78%, #000000) 100%)`,
      }}
      aria-hidden="true"
    >
      {label.slice(0, 2)}
    </div>
  );
}

export function ToastBanner({ message, onDismiss }: { message: string | null; onDismiss: () => void }) {
  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(onDismiss, 2800);
    return () => window.clearTimeout(id);
  }, [message, onDismiss]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-sheet pointer-events-none fixed bottom-[86px] left-1/2 z-[60] max-w-[90vw] -translate-x-1/2 truncate rounded-full border border-[var(--border-strong)] bg-[var(--text-primary)] px-4 py-2 text-center text-[12.5px] font-semibold text-[var(--bg-surface)] shadow-xl lg:bottom-8"
    >
      {message}
    </div>
  );
}
