import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeSlash,
  FileLock,
  Key,
  LockKey,
  MagnifyingGlass,
  Password,
  Vault,
  Warning,
} from '@phosphor-icons/react';
import type { VaultEntry, VaultFile, VaultPayload } from '../core/types';
import { AegisEmblem, ServiceBrandAvatar } from '../renderer/components/BrandMark';
import { TactileInput } from '../renderer/components/TactileUI';
import { parseVaultFile } from './openVault';
import { totpCode } from './totp';

const IDLE_LOCK_MS = 3 * 60 * 1000;
const HIDDEN_LOCK_MS = 60 * 1000;

function decryptInWorker(
  vault: VaultFile,
  password: string,
  keyfile: Uint8Array | null
): Promise<VaultPayload> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event) => {
      worker.terminate();
      if (event.data.ok) resolve(event.data.payload);
      else reject(new Error(event.data.error));
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new Error('No se pudo abrir. Este navegador puede no tener memoria suficiente.'));
    };
    worker.postMessage({ vault, password, keyfile });
  });
}

/** Cierra la caja fuerte por inactividad o si la página queda en segundo plano. */
function useAutoLock(active: boolean, lock: () => void) {
  useEffect(() => {
    if (!active) return;
    let lastActivity = Date.now();
    let hiddenSince: number | null = null;

    const touch = () => (lastActivity = Date.now());
    const expired = () =>
      Date.now() - lastActivity > IDLE_LOCK_MS ||
      (hiddenSince !== null && Date.now() - hiddenSince > HIDDEN_LOCK_MS);
    // Se comprueba con la hora real porque el celular pausa los temporizadores
    const onVisibility = () => {
      if (document.hidden) hiddenSince = Date.now();
      else if (expired()) lock();
      else hiddenSince = null;
    };

    const events = ['pointerdown', 'keydown', 'scroll'] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    document.addEventListener('visibilitychange', onVisibility);
    const timer = setInterval(() => expired() && lock(), 5000);

    return () => {
      events.forEach((e) => window.removeEventListener(e, touch));
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(timer);
    };
  }, [active, lock]);
}

export const WebApp: React.FC = () => {
  const [vault, setVault] = useState<VaultFile | null>(null);
  const [entries, setEntries] = useState<VaultEntry[] | null>(null);
  const lock = React.useCallback(() => setEntries(null), []);
  useAutoLock(entries !== null, lock);

  return (
    <main className="mx-auto w-full max-w-md px-4 pt-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
      {entries && vault ? (
        <Browser vaultName={vault.header.vaultName} entries={entries} onLock={lock} />
      ) : (
        <Unlock vault={vault} onVault={setVault} onOpened={setEntries} />
      )}
    </main>
  );
};

const FileButton: React.FC<{
  icon: React.ReactNode;
  title: string;
  detail: string;
  onFile: (file: File) => void;
}> = ({ icon, title, detail, onFile }) => (
  <label className="tactile-slot rounded-2xl p-4 flex items-center gap-3 cursor-pointer focus-within:ring-2 focus-within:ring-brass-400">
    <span className="w-11 h-11 rounded-xl bg-brass-500/15 text-brass-300 flex items-center justify-center shrink-0">
      {icon}
    </span>
    <span className="min-w-0">
      <span className="block text-sm font-semibold text-ivory-100 truncate">{title}</span>
      <span className="block text-xs text-slate-400">{detail}</span>
    </span>
    <input
      type="file"
      className="sr-only"
      onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) onFile(file);
        e.target.value = '';
      }}
    />
  </label>
);

const Unlock: React.FC<{
  vault: VaultFile | null;
  onVault: (vault: VaultFile) => void;
  onOpened: (entries: VaultEntry[]) => void;
}> = ({ vault, onVault, onOpened }) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keyfile, setKeyfile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadVault = async (file: File) => {
    setError(null);
    try {
      onVault(parseVaultFile(await file.text()));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vault) return;
    setBusy(true);
    setError(null);
    try {
      const payload = await decryptInWorker(vault, password, keyfile?.bytes ?? null);
      setPassword('');
      onOpened(payload.entries.filter((entry) => !entry.deletedAt));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 pt-6">
      <header className="flex items-center gap-3">
        <AegisEmblem className="w-12 h-12" />
        <h1 className="font-display text-3xl font-extrabold">AegisVault</h1>
      </header>

      <FileButton
        icon={<Vault size={24} weight="duotone" />}
        title={vault ? vault.header.vaultName : 'Elegir mi archivo .aegis'}
        detail={
          vault
            ? `Copia del ${new Date(vault.header.updatedAt).toLocaleString('es')}`
            : 'Está en tu OneDrive'
        }
        onFile={loadVault}
      />

      {vault && (
        <form onSubmit={submit} className="space-y-4">
          {vault.header.requiresKeyfile && (
            <FileButton
              icon={<FileLock size={24} weight="duotone" />}
              title={keyfile ? keyfile.name : 'Elegir archivo llave'}
              detail={vault.header.keyfileHint ?? 'El archivo .keyfile de tu USB'}
              onFile={async (file) =>
                setKeyfile({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) })
              }
            />
          )}
          <TactileInput
            label="Contraseña maestra"
            type={showPassword ? 'text' : 'password'}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            icon={<Password size={20} weight="duotone" />}
            rightSlot={
              <button
                type="button"
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                onClick={() => setShowPassword(!showPassword)}
                className="w-11 h-11 flex items-center justify-center text-slate-400"
              >
                {showPassword ? <EyeSlash size={20} /> : <Eye size={20} />}
              </button>
            }
          />
          <button
            type="submit"
            disabled={busy || (vault.header.requiresKeyfile && !keyfile)}
            className="btn-brass w-full py-4 rounded-2xl font-display text-base font-bold flex items-center justify-center gap-2"
          >
            {busy ? 'Abriendo...' : 'Abrir caja fuerte'}
            {!busy && <ArrowRight size={18} weight="bold" />}
          </button>
        </form>
      )}

      {error && (
        <p
          role="alert"
          className="p-3.5 rounded-xl bg-coral-400/10 border border-coral-400/40 text-sm text-coral-300 flex items-start gap-2"
        >
          <Warning size={18} weight="duotone" className="shrink-0 mt-0.5" />
          {error}
        </p>
      )}
    </div>
  );
};

const Browser: React.FC<{ vaultName: string; entries: VaultEntry[]; onLock: () => void }> = ({
  vaultName,
  entries,
  onLock,
}) => {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<VaultEntry | null>(null);
  const listScroll = useRef(0);

  const query = search.trim().toLowerCase();
  const visible = entries
    .filter((e) =>
      [e.title, e.username, e.url, ...(e.tags ?? [])].some((v) => v?.toLowerCase().includes(query))
    )
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.title.localeCompare(b.title, 'es'));

  useEffect(() => {
    window.scrollTo(0, selected ? 0 : listScroll.current);
  }, [selected]);

  if (selected) {
    return <Detail entry={selected} onBack={() => setSelected(null)} />;
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-extrabold truncate">{vaultName}</h1>
        <button
          type="button"
          onClick={onLock}
          className="btn-titanium h-11 px-4 rounded-xl text-sm font-semibold flex items-center gap-2 shrink-0"
        >
          <LockKey size={18} weight="duotone" />
          Cerrar
        </button>
      </header>

      <div className="tactile-slot rounded-xl flex items-center gap-2.5 px-3.5 sticky top-2 z-10 !bg-vault-900">
        <MagnifyingGlass size={20} className="text-slate-500 shrink-0" />
        <input
          type="search"
          aria-label="Buscar"
          placeholder="Buscar..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="web-search w-full bg-transparent py-3 outline-none text-ivory-100 placeholder-slate-500"
        />
      </div>

      <ul className="space-y-2">
        {visible.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              onClick={() => {
                listScroll.current = window.scrollY;
                setSelected(entry);
              }}
              className="w-full tactile-panel rounded-2xl p-3 flex items-center gap-3 text-left active:scale-[0.99]"
            >
              <ServiceBrandAvatar title={entry.title} url={entry.url} category={entry.category} logo={entry.logo} />
              <span className="min-w-0">
                <span className="block font-semibold text-ivory-100 truncate">{entry.title}</span>
                <span className="block text-sm text-slate-400 truncate">
                  {entry.username || entry.cardHolder || entry.fullName || ''}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {visible.length === 0 && (
        <p className="text-center text-sm text-slate-400 py-8">
          {entries.length === 0 ? 'Esta caja fuerte está vacía.' : 'Nada coincide con tu búsqueda.'}
        </p>
      )}
    </div>
  );
};

const Detail: React.FC<{ entry: VaultEntry; onBack: () => void }> = ({ entry, onBack }) => (
  <div className="space-y-3">
    <button
      type="button"
      onClick={onBack}
      className="h-11 pr-3 flex items-center gap-2 text-sm font-semibold text-brass-300"
    >
      <ArrowLeft size={18} weight="bold" />
      Volver
    </button>

    <header className="flex items-center gap-3 pb-2">
      <ServiceBrandAvatar title={entry.title} url={entry.url} category={entry.category} logo={entry.logo} />
      <h1 className="font-display text-2xl font-extrabold break-words min-w-0">{entry.title}</h1>
    </header>

    <Field label="Usuario" value={entry.username} />
    <Field label="Contraseña" value={entry.password} secret />
    {entry.totpSecret && <TotpField secret={entry.totpSecret} />}
    <Field label="Titular" value={entry.cardHolder} />
    <Field label="Número de tarjeta" value={entry.cardNumber} secret />
    <Field label="Vencimiento" value={entry.cardExpiry} />
    <Field label="CVV" value={entry.cardCvv} secret />
    <Field label="Nombre completo" value={entry.fullName} />
    <Field label="Documento" value={entry.documentId} />
    <Field label="Correo" value={entry.email} />
    <Field label="Teléfono" value={entry.phone} />
    <Field label="Sitio web" value={entry.url} />
    <Field label="Notas" value={entry.notes} />
  </div>
);

const Field: React.FC<{ label: string; value?: string; secret?: boolean; display?: string }> = ({
  label,
  value,
  secret,
  display,
}) => {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState<'ok' | 'error' | null>(null);
  if (!value) return null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied('ok');
    } catch {
      setCopied('error');
    }
    setTimeout(() => setCopied(null), 1800);
  };

  return (
    <div className="tactile-panel rounded-2xl p-3 pl-4 flex items-center gap-2">
      <div className="flex-1 min-w-0">
        <span className="etched-label block">{label}</span>
        <span
          className={`block mt-0.5 text-ivory-100 break-all whitespace-pre-wrap ${secret ? 'font-mono' : ''}`}
        >
          {secret && !shown ? '••••••••' : display ?? value}
        </span>
        {copied === 'error' && (
          <span className="block text-xs text-coral-300">No se pudo copiar.</span>
        )}
      </div>
      {secret && (
        <button
          type="button"
          aria-label={`${shown ? 'Ocultar' : 'Mostrar'} ${label.toLowerCase()}`}
          onClick={() => setShown(!shown)}
          className="btn-titanium w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
        >
          {shown ? <EyeSlash size={20} /> : <Eye size={20} />}
        </button>
      )}
      <button
        type="button"
        aria-label={`Copiar ${label.toLowerCase()}`}
        onClick={copy}
        className="btn-titanium w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
      >
        {copied === 'ok' ? <Check size={20} className="text-mint-400" /> : <Copy size={20} />}
      </button>
    </div>
  );
};

const TotpField: React.FC<{ secret: string }> = ({ secret }) => {
  const [totp, setTotp] = useState<{ code: string; remainingSeconds: number } | null>(null);

  useEffect(() => {
    let alive = true;
    const update = () =>
      totpCode(secret)
        .then((next) => alive && setTotp(next))
        .catch(() => alive && setTotp(null));
    update();
    const timer = setInterval(update, 1000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [secret]);

  if (!totp) return null;
  return (
    <div className="relative">
      <Field label="Código de verificación" value={totp.code} />
      <span className="absolute top-3 right-16 text-xs font-mono text-cobalt-400 flex items-center gap-1">
        <Key size={12} weight="fill" />
        {totp.remainingSeconds}s
      </span>
    </div>
  );
};
