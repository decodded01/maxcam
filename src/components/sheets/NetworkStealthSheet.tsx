import React, { useEffect, useState } from 'react';
import { Globe, Shield } from 'lucide-react';
import type { ProxyEngineConfig, VpnHideConfig } from '../../types/copg';
import { BottomSheet } from '../ui/Primitives';
import { ProxyEngineBody, VpnHideBody } from './DeepModuleSheets';

interface NetworkStealthSheetProps {
  open: boolean;
  initialTab?: 'vpnhide' | 'proxy';
  onClose: () => void;
  vpnHide: VpnHideConfig;
  proxyEngine: ProxyEngineConfig;
  onUpdateVpnHide: (patch: Partial<VpnHideConfig>, log?: string) => void;
  onUpdateProxyEngine: (patch: Partial<ProxyEngineConfig>, log?: string) => void;
}

export function NetworkStealthSheet({
  open,
  initialTab = 'vpnhide',
  onClose,
  vpnHide,
  proxyEngine,
  onUpdateVpnHide,
  onUpdateProxyEngine,
}: NetworkStealthSheetProps) {
  const [tab, setTab] = useState<'vpnhide' | 'proxy'>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Network Stealth & Proxy Engine"
      subtitle="System-level Binder/GKI2 VPN concealment alongside root daemon Xray & sing-box routing."
      maxWidthClass="md:max-w-[660px]"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[var(--bg-surface-subtle)] p-1">
          <button
            type="button"
            onClick={() => setTab('vpnhide')}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-bold transition-colors ${
              tab === 'vpnhide'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            VPN Hide Next
          </button>
          <button
            type="button"
            onClick={() => setTab('proxy')}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-[12.5px] font-bold transition-colors ${
              tab === 'proxy'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            Proxy Engine
          </button>
        </div>

        {tab === 'vpnhide' ? (
          <VpnHideBody config={vpnHide} onChange={onUpdateVpnHide} />
        ) : (
          <ProxyEngineBody config={proxyEngine} onChange={onUpdateProxyEngine} />
        )}
      </div>
    </BottomSheet>
  );
}
