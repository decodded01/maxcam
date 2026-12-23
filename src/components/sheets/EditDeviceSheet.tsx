import React, { useEffect, useState } from 'react';
import type { DeviceProfile } from '../../types/copg';
import { BottomSheet } from '../ui/Primitives';

interface EditDeviceSheetProps {
  open: boolean;
  initialDevice: DeviceProfile | null;
  isNew: boolean;
  onClose: () => void;
  onSave: (device: DeviceProfile) => void;
}

export function EditDeviceSheet({ open, initialDevice, isNew, onClose, onSave }: EditDeviceSheetProps) {
  const [draft, setDraft] = useState<DeviceProfile | null>(initialDevice);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && initialDevice) {
      setDraft({ ...initialDevice });
      setError('');
    }
  }, [open, initialDevice]);

  if (!draft) return null;

  const setField = <K extends keyof DeviceProfile>(key: K, value: DeviceProfile[K]) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSave = () => {
    if (!draft.name.trim()) {
      setError('Profile name is required.');
      return;
    }
    if (!draft.model.trim()) {
      setError('Model identifier is required.');
      return;
    }
    onSave({
      ...draft,
      name: draft.name.trim(),
      model: draft.model.trim(),
    });
  };

  const inputClass =
    'h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none';

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={isNew ? 'Add Device Profile' : `Edit ${draft.name}`}
      subtitle="Configure build properties exposed to apps mapped to this device."
      footer={
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[14px] font-semibold text-[var(--text-primary)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="h-11 flex-1 rounded-2xl text-[14px] font-semibold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Save Profile
          </button>
        </div>
      }
    >
      <div className="space-y-3.5">
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[13px] font-medium text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
            Display Name
            <input
              type="text"
              value={draft.name}
              onChange={(e) => setField('name', e.target.value)}
              className={`mt-1 ${inputClass}`}
              placeholder="REDMAGIC 11 Pro"
            />
          </label>
          <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
            Brand
            <input
              type="text"
              value={draft.brand}
              onChange={(e) => setField('brand', e.target.value)}
              className={`mt-1 ${inputClass}`}
              placeholder="REDMAGIC"
            />
          </label>
          <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
            Model (ro.product.model)
            <input
              type="text"
              value={draft.model}
              onChange={(e) => setField('model', e.target.value)}
              className={`font-mono-tech mt-1 ${inputClass}`}
            />
          </label>
          <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
            Manufacturer
            <input
              type="text"
              value={draft.manufacturer}
              onChange={(e) => setField('manufacturer', e.target.value)}
              className={`mt-1 ${inputClass}`}
            />
          </label>
          <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
            Device Codename
            <input
              type="text"
              value={draft.device}
              onChange={(e) => setField('device', e.target.value)}
              className={`font-mono-tech mt-1 ${inputClass}`}
            />
          </label>
          <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
            Board / Hardware
            <input
              type="text"
              value={draft.board}
              onChange={(e) => setField('board', e.target.value)}
              className={`font-mono-tech mt-1 ${inputClass}`}
            />
          </label>
          <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
            CPU
            <input
              type="text"
              value={draft.cpu}
              onChange={(e) => setField('cpu', e.target.value)}
              className={`mt-1 ${inputClass}`}
            />
          </label>
          <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
            GPU
            <input
              type="text"
              value={draft.gpu}
              onChange={(e) => setField('gpu', e.target.value)}
              className={`mt-1 ${inputClass}`}
            />
          </label>
          <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
            Android Version
            <input
              type="text"
              value={draft.androidVersion}
              onChange={(e) => setField('androidVersion', e.target.value)}
              className={`mt-1 ${inputClass}`}
            />
          </label>
          <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
            SDK / API Level
            <input
              type="number"
              value={draft.sdk}
              onChange={(e) => setField('sdk', Number(e.target.value) || 34)}
              className={`font-mono-tech mt-1 ${inputClass}`}
            />
          </label>
        </div>

        <label className="block text-[12px] font-semibold text-[var(--text-secondary)]">
          Build Fingerprint
          <textarea
            rows={2}
            value={draft.fingerprint}
            onChange={(e) => setField('fingerprint', e.target.value)}
            className="font-mono-tech mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-[12px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </label>
      </div>
    </BottomSheet>
  );
}
