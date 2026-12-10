import React, { useEffect, useState } from 'react';
import { CheckCircle, CloudArrowUp, FolderOpen, Warning } from '@phosphor-icons/react';
import type { BackupStatus } from '../../../electron/ipcHandlers';

function cleanError(error: unknown): string {
  return (error as Error).message.replace(/^Error invoking remote method '[^']+':\s*Error:\s*/i, '');
}

function useBackupStatus() {
  const [status, setStatus] = useState<BackupStatus | null>(null);
  useEffect(() => {
    const unsubscribe = window.vaultApi.onBackupStatus(setStatus);
    window.vaultApi.getBackupStatus().then(setStatus).catch(() => {});
    return unsubscribe;
  }, []);
  return [status, setStatus] as const;
}

export const BackupPanel: React.FC<{ requiresKeyfile: boolean }> = ({ requiresKeyfile }) => {
  const [status, setStatus] = useBackupStatus();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const run = async (action: () => Promise<BackupStatus | null>) => {
    setBusy(true);
    setActionError(null);
    try {
      const next = await action();
      if (next) setStatus(next);
    } catch (error) {
      setActionError(cleanError(error));
    } finally {
      setBusy(false);
    }
  };

  const error = actionError ?? status?.error;

  return (
    <div className="p-6 rounded-3xl tactile-panel space-y-5">
      <div>
        <h3 className="font-display text-lg font-bold text-ivory-100 flex items-center gap-2">
          <CloudArrowUp size={20} weight="duotone" className="text-brass-400" />
          Copia automática
        </h3>
        <p className="text-xs text-slate-400 mt-1">
          Elige una carpeta de OneDrive, Google Drive o una memoria USB. Cada vez que guardes algo,
          allí queda una copia cifrada de tu caja fuerte.
        </p>
      </div>

      {status?.enabled && (
        <div className="tactile-slot rounded-xl p-4 space-y-2">
          <span className="etched-label">Carpeta</span>
          <p className="text-xs font-mono text-ivory-200 break-all">
            {status.filePath ?? status.folder}
          </p>
          {status.lastSuccessAt && (
            <p
              className={`text-xs flex items-center gap-1.5 ${
                status.error ? 'text-slate-400' : 'text-mint-300'
              }`}
            >
              {!status.error && <CheckCircle size={15} weight="fill" />}
              Última copia: {new Date(status.lastSuccessAt).toLocaleString('es')}
            </p>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-coral-400/10 border border-coral-400/40 text-xs text-coral-300 flex items-start gap-2"
        >
          <Warning size={16} weight="duotone" className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {status?.enabled ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(window.vaultApi.runBackupNow)}
              className="btn-brass px-5 py-2.5 rounded-lg font-display text-sm font-bold"
            >
              {busy ? 'Copiando...' : 'Copiar ahora'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(window.vaultApi.chooseBackupFolder)}
              className="btn-titanium px-4 py-2.5 rounded-lg text-xs font-semibold"
            >
              Cambiar carpeta
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => run(window.vaultApi.disableBackup)}
              className="px-3 py-2.5 text-xs text-slate-400 hover:text-coral-300"
            >
              Desactivar
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => run(window.vaultApi.chooseBackupFolder)}
            className="btn-brass px-5 py-2.5 rounded-lg font-display text-sm font-bold flex items-center gap-2"
          >
            <FolderOpen size={17} weight="duotone" />
            Elegir carpeta
          </button>
        )}
      </div>

      {requiresKeyfile && (
        <p className="text-[11px] text-brass-300">
          No guardes tu archivo llave (.keyfile) en la misma carpeta que la copia.
        </p>
      )}
    </div>
  );
};

/** Aviso flotante cuando la última copia falló. */
export const BackupAlert: React.FC<{ onReview: () => void }> = ({ onReview }) => {
  const [status] = useBackupStatus();
  const [dismissed, setDismissed] = useState<string | null>(null);

  if (!status?.error || dismissed === status.error) return null;

  return (
    <div
      role="alert"
      className="no-print fixed bottom-5 right-5 z-30 max-w-sm p-4 rounded-2xl bg-vault-850 border border-coral-400/45 shadow-2xl flex items-start gap-3"
    >
      <Warning size={20} weight="duotone" className="text-coral-300 shrink-0 mt-0.5" />
      <div className="space-y-2">
        <p className="text-[13px] font-semibold text-ivory-100">No se actualizó tu copia</p>
        <p className="text-xs text-slate-400">{status.error}</p>
        <div className="flex gap-3 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setDismissed(status.error ?? null);
              onReview();
            }}
            className="text-brass-300 hover:text-brass-400"
          >
            Revisar
          </button>
          <button
            type="button"
            onClick={() => setDismissed(status.error ?? null)}
            className="text-slate-400 hover:text-ivory-100"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
