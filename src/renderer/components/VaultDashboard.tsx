import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { FileLock, LockKey, Trash, Warning, X } from '@phosphor-icons/react';
import { TactileInput } from './TactileUI';
import type { VaultHeaderSummary } from '../../../electron/ipcHandlers';
import type { PasswordHealthReport, VaultEntry, VaultSettings } from '../../core/types';
import { EntryModal, type EntryPreset } from './EntryModal';
import { SecurityCenter, type SecTab } from './SecurityCenter';
import { BackupAlert } from './BackupPanel';
import { Modal } from './Modal';
import { SECTION_TITLES, Sidebar, type NavSection } from './dashboard/Sidebar';
import { EntryBrowser } from './dashboard/EntryBrowser';
import { HealthView } from './dashboard/HealthView';
import { TrashView } from './dashboard/TrashView';
import { EmptyVault } from './dashboard/EmptyVault';

interface VaultDashboardProps {
  summary: VaultHeaderSummary;
  entries: VaultEntry[];
  settings: VaultSettings;
  clipboardCountdown: number;
  windowBlurred: boolean;
  onEntriesUpdated: (entries: VaultEntry[], summary?: VaultHeaderSummary) => void;
  onSummaryUpdated: (summary: VaultHeaderSummary) => void;
  onSettingsUpdated: (settings: VaultSettings) => void;
  onLock: () => void;
}

export const VaultDashboard: React.FC<VaultDashboardProps> = ({
  summary,
  entries,
  settings,
  clipboardCountdown,
  windowBlurred,
  onEntriesUpdated,
  onSummaryUpdated,
  onSettingsUpdated,
  onLock,
}) => {
  const [nav, setNav] = useState<NavSection>('all');
  const [securityTab, setSecurityTab] = useState<SecTab>('shamir');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(entries[0]?.id ?? null);
  const [modalState, setModalState] = useState<
    { mode: 'new'; preset?: EntryPreset } | { mode: 'edit'; entry: VaultEntry } | null
  >(null);
  const [healthReport, setHealthReport] = useState<PasswordHealthReport | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [confirmTrashEntry, setConfirmTrashEntry] = useState<VaultEntry | null>(null);
  const [purgeTarget, setPurgeTarget] = useState<{ entryId?: string; title?: string; purgeAll?: boolean } | null>(null);
  const [purgePassword, setPurgePassword] = useState('');
  const [purgeKeyfilePath, setPurgeKeyfilePath] = useState<string | null>(null);
  const [purgeError, setPurgeError] = useState<string | null>(null);
  const [purgeBusy, setPurgeBusy] = useState(false);

  const activeEntries = useMemo(() => entries.filter((e) => !e.deletedAt), [entries]);
  const trashedEntries = useMemo(() => entries.filter((e) => Boolean(e.deletedAt)), [entries]);

  useEffect(() => {
    if (nav === 'health') {
      window.vaultApi.auditHealth().then(setHealthReport);
    }
  }, [nav, entries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeEntries.filter((entry) => {
      if (nav === 'favorites' && !entry.favorite) return false;
      if (
        (nav === 'login' || nav === 'card' || nav === 'note' || nav === 'identity') &&
        entry.category !== nav
      ) {
        return false;
      }
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.username?.toLowerCase().includes(q) ||
        entry.url?.toLowerCase().includes(q) ||
        entry.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [activeEntries, nav, search]);

  const selectedEntry = useMemo(
    () => filteredEntries.find((e) => e.id === selectedId) ?? filteredEntries[0] ?? null,
    [filteredEntries, selectedId]
  );

  const handleCopy = async (label: string, value?: string) => {
    if (!value) return;
    await window.vaultApi.copySecret(value);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleSaveEntry = async (
    input: Omit<VaultEntry, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => {
    const res = await window.vaultApi.saveEntry(input);
    onEntriesUpdated(res.entries, res.summary);
    if (!input.id && res.entries[0]) {
      setSelectedId(res.entries[0].id);
      if (nav === 'security' || nav === 'health') setNav('all');
    }
  };

  const handleMoveToTrash = async (id: string) => {
    const res = await window.vaultApi.deleteEntry(id);
    onEntriesUpdated(res.entries, res.summary);
    if (selectedId === id) setSelectedId(null);
    setConfirmTrashEntry(null);
  };

  const handleRestoreEntry = async (id: string) => {
    const res = await window.vaultApi.restoreEntry(id);
    onEntriesUpdated(res.entries, res.summary);
  };

  const handleConfirmPermanentPurge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purgeTarget) return;
    setPurgeError(null);
    setPurgeBusy(true);
    try {
      const res = await window.vaultApi.purgeEntryPermanent({
        entryId: purgeTarget.entryId,
        purgeAll: purgeTarget.purgeAll,
        masterPassword: purgePassword,
        keyfilePath: summary.requiresKeyfile ? purgeKeyfilePath : null,
      });
      onEntriesUpdated(res.entries, res.summary);
      setPurgeTarget(null);
      setPurgePassword('');
      setPurgeKeyfilePath(null);
    } catch (err) {
      setPurgeError(
        (err as Error).message.replace(/^Error invoking remote method '[^']+':\s*Error:\s*/i, '')
      );
    } finally {
      setPurgeBusy(false);
    }
  };

  const handleToggleFav = async (id: string) => {
    const updated = await window.vaultApi.toggleFavorite(id);
    onEntriesUpdated(updated);
  };

  const shouldBlur = windowBlurred && settings.blurSensitiveOnBlur;

  return (
    <div className="h-full w-full vault-chassis text-ivory-100 flex overflow-hidden">
      <Sidebar
        nav={nav}
        onNavigate={(next) => {
          setSecurityTab('shamir');
          setNav(next);
        }}
        onNew={() => setModalState({ mode: 'new' })}
        onLock={onLock}
        summary={summary}
        activeEntries={activeEntries}
        trashCount={trashedEntries.length}
        clipboardCountdown={clipboardCountdown}
        clipboardTotal={settings.clipboardClearSeconds}
      />

      {nav === 'security' ? (
        <SecurityCenter
          key={securityTab}
          initialTab={securityTab}
          summary={summary}
          settings={settings}
          onSummaryUpdated={onSummaryUpdated}
          onSettingsUpdated={onSettingsUpdated}
        />
      ) : nav === 'health' ? (
        <HealthView
          report={healthReport}
          onFix={(entryId) => {
            const target = entries.find((e) => e.id === entryId);
            if (target) setModalState({ mode: 'edit', entry: target });
          }}
        />
      ) : nav === 'trash' ? (
        <TrashView
          entries={trashedEntries}
          onRestore={handleRestoreEntry}
          onPurge={(target) => {
            setPurgeError(null);
            setPurgePassword('');
            setPurgeTarget(target);
          }}
        />
      ) : activeEntries.length === 0 ? (
        <EmptyVault
          showRecoveryTip={!summary.recovery?.enabled}
          onPick={(preset) => setModalState({ mode: 'new', preset })}
          onOpenSecurity={() => setNav('security')}
        />
      ) : (
        <EntryBrowser
          sectionTitle={SECTION_TITLES[nav]}
          entries={filteredEntries}
          selected={selectedEntry}
          onSelect={setSelectedId}
          search={search}
          onSearch={setSearch}
          blur={shouldBlur}
          copiedField={copiedField}
          onCopy={handleCopy}
          onToggleFav={handleToggleFav}
          onEdit={(entry) => setModalState({ mode: 'edit', entry })}
          onTrash={setConfirmTrashEntry}
        />
      )}

      <BackupAlert
        onReview={() => {
          setSecurityTab('backup');
          setNav('security');
        }}
      />

      <AnimatePresence>
        {modalState && (
          <EntryModal
            key="entry"
            initialEntry={modalState.mode === 'edit' ? modalState.entry : null}
            preset={modalState.mode === 'new' ? modalState.preset : null}
            onClose={() => setModalState(null)}
            onSave={handleSaveEntry}
          />
        )}

        {/* Mover a la Papelera (reversible) */}
        {confirmTrashEntry && (
          <Modal key="trash" onClose={() => setConfirmTrashEntry(null)}>
            <div className="tactile-panel rounded-3xl p-6 space-y-4 !bg-vault-900/95">
              <span className="w-12 h-12 rounded-2xl bg-brass-500/15 text-brass-300 flex items-center justify-center">
                <Trash size={26} weight="duotone" />
              </span>
              <h3 className="font-display text-xl font-bold">¿Mover a la papelera?</h3>
              <p className="text-[13px] text-slate-300">
                <strong className="text-ivory-100">{confirmTrashEntry.title}</strong> se moverá a la{' '}
                <strong>papelera segura</strong>. Podrás restaurarla cuando quieras.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmTrashEntry(null)}
                  className="btn-titanium px-4 py-2.5 rounded-xl text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => handleMoveToTrash(confirmTrashEntry.id)}
                  className="btn-brass px-5 py-2.5 rounded-xl font-display text-xs font-bold"
                >
                  Mover a la papelera
                </button>
              </div>
            </div>
          </Modal>
        )}

        {/* Borrado definitivo: exige contraseña maestra */}
        {purgeTarget && (
          <Modal key="purge" onClose={() => setPurgeTarget(null)}>
            <form
              onSubmit={handleConfirmPermanentPurge}
              className="tactile-panel rounded-3xl p-6 space-y-4 !bg-vault-900/95 !border-coral-400/35"
            >
              <div className="flex items-start justify-between">
                <span className="w-12 h-12 rounded-2xl bg-coral-400/15 text-coral-300 flex items-center justify-center">
                  <LockKey size={26} weight="duotone" />
                </span>
                <button
                  type="button"
                  aria-label="Cerrar"
                  onClick={() => setPurgeTarget(null)}
                  className="text-slate-400 hover:text-ivory-100"
                >
                  <X size={16} weight="bold" />
                </button>
              </div>
              <div>
                <h3 className="font-display text-xl font-bold">Confirmar borrado definitivo</h3>
                <p className="text-[13px] text-slate-400 mt-1">
                  {purgeTarget.purgeAll
                    ? 'Se eliminarán permanentemente todos los elementos de la papelera.'
                    : `Se eliminará permanentemente "${purgeTarget.title}". Esta acción no se puede deshacer.`}
                </p>
              </div>

              {purgeError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-coral-400/10 border border-coral-400/40 text-xs text-coral-300 flex items-start gap-2"
                >
                  <Warning size={15} weight="duotone" className="shrink-0 mt-0.5" />
                  <span>{purgeError}</span>
                </div>
              )}

              <TactileInput
                label="Contraseña maestra"
                type="password"
                required
                autoFocus
                value={purgePassword}
                onChange={(e) => setPurgePassword(e.target.value)}
              />

              {summary.requiresKeyfile && (
                <div className="tactile-slot rounded-xl p-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-brass-300 truncate">
                    {purgeKeyfilePath || 'Adjunta tu archivo llave USB...'}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const p = await window.vaultApi.pickKeyfileDialog();
                      if (p) setPurgeKeyfilePath(p);
                    }}
                    className="btn-titanium px-2.5 py-1.5 rounded-md text-xs flex items-center gap-1 shrink-0"
                  >
                    <FileLock size={13} weight="duotone" />
                    Llave USB
                  </button>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPurgeTarget(null)}
                  className="btn-titanium px-4 py-2.5 rounded-xl text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={purgeBusy}
                  className="px-5 py-2.5 rounded-xl bg-coral-400 hover:bg-coral-300 disabled:opacity-50 text-xs font-bold text-vault-950 transition-colors"
                >
                  {purgeBusy ? 'Verificando...' : 'Eliminar definitivamente'}
                </button>
              </div>
            </form>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
};
