import React, { useEffect, useState } from 'react';
import type { VaultHeaderSummary } from '../../electron/ipcHandlers';
import type { UnlockedResponse } from '../../electron/preload';
import type { VaultEntry, VaultSettings } from '../core/types';
import { UnlockView } from './components/UnlockView';
import { VaultDashboard } from './components/VaultDashboard';

export const App: React.FC = () => {
  const [lastVault, setLastVault] = useState<VaultHeaderSummary | null>(null);
  const [unlockedSummary, setUnlockedSummary] = useState<VaultHeaderSummary | null>(null);
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [settings, setSettings] = useState<VaultSettings>({
    autoLockMinutes: 5,
    clipboardClearSeconds: 15,
    blurSensitiveOnBlur: true,
  });
  const [lockReason, setLockReason] = useState<'manual' | 'timeout' | 'system' | null>(null);
  const [clipboardCountdown, setClipboardCountdown] = useState(0);
  const [windowBlurred, setWindowBlurred] = useState(false);

  useEffect(() => {
    window.vaultApi.getLastVault().then((summary) => {
      if (summary) setLastVault(summary);
    });

    const unsubLock = window.vaultApi.onVaultLocked((reason) => {
      setUnlockedSummary((prev) => {
        if (prev) setLastVault(prev);
        return null;
      });
      setEntries([]);
      setLockReason(reason);
    });

    const unsubClip = window.vaultApi.onClipboardCountdown((secs) => {
      setClipboardCountdown(secs);
    });

    const onBlur = () => setWindowBlurred(true);
    const onFocus = () => setWindowBlurred(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        window.vaultApi.lockVault();
      }
    };

    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      unsubLock();
      unsubClip();
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleUnlocked = (res: UnlockedResponse) => {
    setUnlockedSummary(res.summary);
    setLastVault(res.summary);
    setEntries(res.entries);
    setSettings(res.settings);
    setLockReason(null);
  };

  return (
    <div className="h-screen w-full flex flex-col overflow-hidden bg-vault-950">
      {/* Integrated dark frameless drag strip (matches 36px Windows titleBarOverlay) */}
      <div className="no-print h-9 w-full bg-vault-950/95 border-b border-white/[0.05] app-drag-region flex items-center px-4 shrink-0 z-40">
        <span className="etched-label text-slate-500">AEGISVAULT · OFFLINE ENCLAVE</span>
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        {!unlockedSummary ? (
          <UnlockView
            initialVault={lastVault}
            lockReason={lockReason}
            onUnlocked={handleUnlocked}
          />
        ) : (
          <div className="animate-vault-enter h-full w-full overflow-hidden">
            <VaultDashboard
              summary={unlockedSummary}
              entries={entries}
              settings={settings}
              clipboardCountdown={clipboardCountdown}
              windowBlurred={windowBlurred}
              onEntriesUpdated={(nextEntries, nextSummary) => {
                setEntries(nextEntries);
                if (nextSummary) setUnlockedSummary(nextSummary);
              }}
              onSummaryUpdated={(nextSummary) => {
                setUnlockedSummary(nextSummary);
                setLastVault(nextSummary);
              }}
              onSettingsUpdated={setSettings}
              onLock={() => window.vaultApi.lockVault()}
            />
          </div>
        )}
      </div>
    </div>
  );
};
