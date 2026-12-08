import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowCounterClockwise,
  Bank,
  Copy,
  CreditCard,
  DeviceMobile,
  EnvelopeSimple,
  Eye,
  EyeSlash,
  FileLock,
  GlobeHemisphereWest,
  Heartbeat,
  IdentificationCard,
  Key,
  LockKey,
  MagnifyingGlass,
  NotePencil,
  PencilSimple,
  Plus,
  ShieldCheck,
  Star,
  Trash,
  Usb,
  Vault,
  Warning,
  X,
} from '@phosphor-icons/react';
import { AegisEmblem, ServiceBrandAvatar } from './BrandMark';
import { Card3D } from './Card3D';
import { TactileInput, TiltCard3D } from './TactileUI';
import { HealthGyro3D } from './Visual3D';
import type { VaultHeaderSummary } from '../../../electron/ipcHandlers';
import type { TotpCodeResult } from '../../core/totp';
import type {
  EntryCategory,
  PasswordHealthReport,
  VaultEntry,
  VaultSettings,
} from '../../core/types';
import { EntryModal, type EntryPreset } from './EntryModal';
import { SecurityCenter } from './SecurityCenter';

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

type NavSection = 'all' | 'favorites' | EntryCategory | 'trash' | 'health' | 'security';

const QUICK_TEMPLATES: Array<{
  title: string;
  desc: string;
  icon: React.ReactNode;
  preset: EntryPreset;
}> = [
  {
    title: 'Correo Electrónico',
    desc: 'Gmail, Outlook, Proton...',
    icon: <EnvelopeSimple size={22} weight="duotone" className="text-brass-400" />,
    preset: { category: 'login', title: 'Gmail', url: 'https://mail.google.com', tags: ['correo'] },
  },
  {
    title: 'Cuenta Bancaria',
    desc: 'Banca en línea y apps',
    icon: <Bank size={22} weight="duotone" className="text-cobalt-400" />,
    preset: { category: 'login', title: 'Mi Banco', tags: ['banco'] },
  },
  {
    title: 'Red Social o Web',
    desc: 'Instagram, GitHub, Netflix...',
    icon: <GlobeHemisphereWest size={22} weight="duotone" className="text-indigo-300" />,
    preset: { category: 'login', title: '', tags: ['web'] },
  },
  {
    title: 'Tarjeta Débito / Crédito',
    desc: 'Número, vencimiento y CVV',
    icon: <CreditCard size={22} weight="duotone" className="text-amber-300" />,
    preset: { category: 'card', title: 'Tarjeta Principal', tags: ['finanzas'] },
  },
  {
    title: 'Nota Privada',
    desc: 'Claves Wi-Fi, frases semilla...',
    icon: <NotePencil size={22} weight="duotone" className="text-teal-300" />,
    preset: { category: 'note', title: 'Nota Confidencial', tags: ['privado'] },
  },
  {
    title: 'Documento / Identidad',
    desc: 'Pasaporte, cédula, datos...',
    icon: <IdentificationCard size={22} weight="duotone" className="text-slate-300" />,
    preset: { category: 'identity', title: 'Mis Datos Personales', tags: ['personal'] },
  },
];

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
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(entries[0]?.id ?? null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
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
      {/* LEFT SIDEBAR */}
      <aside className="no-print w-64 bg-vault-900/90 border-r border-vault-800 flex flex-col justify-between p-4 shrink-0">
        <div className="space-y-5">
          <div className="px-2 pt-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AegisEmblem className="w-6 h-6" />
                <span className="font-display text-sm font-bold tracking-[0.16em] text-ivory-100">
                  AEGISVAULT
                </span>
              </div>
              {summary.requiresKeyfile && (
                <span title="Protegida con llave USB">
                  <Usb size={15} weight="duotone" className="text-brass-400" />
                </span>
              )}
            </div>
            <p className="text-xs font-semibold text-brass-300/90 truncate mt-2">
              {summary.vaultName}
            </p>
            <p className="text-[11px] text-slate-400">{activeEntries.length} guardados</p>
          </div>

          <button
            type="button"
            onClick={() => setModalState({ mode: 'new' })}
            className="btn-brass w-full py-2.5 px-3.5 rounded-lg font-display text-sm font-bold flex items-center justify-center gap-2"
          >
            <Plus size={16} weight="bold" />
            Guardar contraseña
          </button>

          <nav className="space-y-1">
            {(
              [
                { id: 'all', label: 'Todo', icon: <Vault size={17} weight="duotone" /> },
                { id: 'favorites', label: 'Favoritas', icon: <Star size={17} weight="duotone" /> },
                { id: 'login', label: 'Cuentas y Webs', icon: <Key size={17} weight="duotone" /> },
                { id: 'card', label: 'Tarjetas', icon: <CreditCard size={17} weight="duotone" /> },
                { id: 'note', label: 'Notas Privadas', icon: <NotePencil size={17} weight="duotone" /> },
                { id: 'identity', label: 'Documentos', icon: <IdentificationCard size={17} weight="duotone" /> },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setNav(item.id)}
                className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2.5 transition ${
                  nav === item.id
                    ? 'bg-vault-800 text-brass-300 border border-brass-500/20'
                    : 'text-slate-400 hover:bg-vault-800/50 hover:text-ivory-100'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}

            <div className="pt-3 mt-3 border-t border-vault-800 space-y-1">
              <button
                type="button"
                onClick={() => setNav('trash')}
                className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition ${
                  nav === 'trash'
                    ? 'bg-vault-800 text-brass-300 border border-brass-500/20'
                    : 'text-slate-400 hover:bg-vault-800/50 hover:text-ivory-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Trash size={17} weight="duotone" />
                  Papelera
                </span>
                {trashedEntries.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-vault-800 text-[10px] font-mono text-brass-300">
                    {trashedEntries.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setNav('health')}
                className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2.5 transition ${
                  nav === 'health'
                    ? 'bg-vault-800 text-brass-300 border border-brass-500/20'
                    : 'text-slate-400 hover:bg-vault-800/50 hover:text-ivory-100'
                }`}
              >
                <Heartbeat size={17} weight="duotone" />
                Revisar contraseñas
              </button>
              <button
                type="button"
                onClick={() => setNav('security')}
                className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition ${
                  nav === 'security'
                    ? 'bg-vault-800 text-brass-300 border border-brass-500/20'
                    : 'text-slate-400 hover:bg-vault-800/50 hover:text-ivory-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck size={17} weight="duotone" />
                  Escudo y Respaldos
                </span>
                {!summary.recovery?.enabled && (
                  <span
                    className="w-2 h-2 rounded-full bg-brass-400"
                    title="Te recomendamos crear tus tarjetas QR de emergencia"
                  />
                )}
              </button>
            </div>
          </nav>
        </div>

        <div className="space-y-2.5">
          {clipboardCountdown > 0 && (
            <div className="px-3 py-2 rounded-xl bg-brass-500/10 border border-brass-500/30 text-xs text-brass-300 flex items-center justify-between">
              <span>Portapapeles se borra en</span>
              <span className="font-mono font-bold">{clipboardCountdown}s</span>
            </div>
          )}

          <button
            type="button"
            onClick={onLock}
            className="btn-titanium w-full py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 hover:text-rose-300"
          >
            <LockKey size={16} weight="duotone" />
            Cerrar Caja Fuerte (Ctrl+L)
          </button>
        </div>
      </aside>

      {/* MAIN AREA */}
      {nav === 'security' ? (
        <SecurityCenter
          summary={summary}
          settings={settings}
          onSummaryUpdated={onSummaryUpdated}
          onSettingsUpdated={onSettingsUpdated}
        />
      ) : nav === 'health' ? (
        <div className="flex-1 overflow-y-auto p-8 space-y-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-ivory-100">
              Revisión de Seguridad (100% Offline)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Detecta contraseñas repetidas, débiles o cuentas sin 2FA (sin obligarte a cambiar claves fuertes por fecha).
            </p>
          </div>

          {healthReport && (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
                <div className="tactile-panel rounded-2xl p-4 flex flex-col items-center justify-center">
                  <HealthGyro3D score={healthReport.score} />
                  <div className="text-center -mt-2">
                    <span className="etched-label">Índice de Seguridad</span>
                    <div className="font-display text-3xl font-bold text-brass-400">
                      {healthReport.score}/100
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-2 grid grid-cols-3 gap-4">
                  <div className="p-5 rounded-2xl tactile-panel">
                    <span className="etched-label">Débiles</span>
                    <div className="font-display text-3xl font-bold text-amber-400 mt-2">
                      {healthReport.weakCount}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">&lt; 60 bits de entropía</p>
                  </div>
                  <div className="p-5 rounded-2xl tactile-panel">
                    <span className="etched-label">Repetidas</span>
                    <div className="font-display text-3xl font-bold text-rose-400 mt-2">
                      {healthReport.reusedCount}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">Claves duplicadas</p>
                  </div>
                  <div className="p-5 rounded-2xl tactile-panel">
                    <span className="etched-label">Sin 2FA (opcional)</span>
                    <div className="font-display text-3xl font-bold text-cobalt-400 mt-2">
                      {healthReport.no2faCount}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">Sin código TOTP</p>
                  </div>
                </div>
              </div>

              {healthReport.issues.length === 0 ? (
                <div className="p-6 rounded-2xl bg-brass-500/10 border border-brass-500/30 text-brass-300 text-sm">
                  Todo en orden: tus contraseñas guardadas son únicas y fuertes.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {healthReport.issues.map((issue, i) => (
                    <div
                      key={`${issue.entryId}-${i}`}
                      className="p-4 rounded-xl tactile-panel flex items-center justify-between"
                    >
                      <div className="flex items-start gap-3">
                        <Warning
                          size={18}
                          weight="duotone"
                          className={`mt-0.5 ${
                            issue.severity === 'high'
                              ? 'text-rose-400'
                              : issue.severity === 'medium'
                                ? 'text-amber-400'
                                : 'text-cobalt-400'
                          }`}
                        />
                        <div>
                          <div className="text-sm font-semibold text-ivory-100">
                            {issue.entryTitle}
                          </div>
                          <div className="text-xs text-slate-400">{issue.message}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const target = entries.find((e) => e.id === issue.entryId);
                          if (target) setModalState({ mode: 'edit', entry: target });
                        }}
                        className="btn-titanium px-3.5 py-1.5 rounded-lg text-xs font-medium"
                      >
                        Mejorar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      ) : nav === 'trash' ? (
        <div className="flex-1 overflow-y-auto p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-ivory-100 flex items-center gap-2.5">
                <Trash size={24} weight="duotone" className="text-brass-400" />
                Papelera Segura
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Las contraseñas eliminadas siguen cifradas aquí. Para borrarlas definitivamente se
                exige tu contraseña maestra.
              </p>
            </div>
            {trashedEntries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setPurgeError(null);
                  setPurgePassword('');
                  setPurgeTarget({ purgeAll: true });
                }}
                className="btn-titanium px-4 py-2 rounded-lg text-xs font-semibold text-rose-300 hover:border-rose-500/40"
              >
                Vaciar Papelera ({trashedEntries.length})
              </button>
            )}
          </div>

          {trashedEntries.length === 0 ? (
            <div className="tactile-panel rounded-2xl p-10 text-center text-sm text-slate-400">
              La papelera está vacía.
            </div>
          ) : (
            <div className="space-y-3 max-w-3xl">
              {trashedEntries.map((item) => (
                <div
                  key={item.id}
                  className="tactile-panel rounded-xl p-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <ServiceBrandAvatar
                      title={item.title}
                      url={item.url}
                      category={item.category}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ivory-100 truncate">{item.title}</p>
                      <p className="text-xs text-slate-400 truncate">
                        {item.username || item.email || item.category} • Eliminado el{' '}
                        {item.deletedAt ? new Date(item.deletedAt).toLocaleString() : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRestoreEntry(item.id)}
                      className="btn-titanium px-3 py-1.5 rounded-lg text-xs font-semibold text-brass-300 flex items-center gap-1.5"
                    >
                      <ArrowCounterClockwise size={14} weight="duotone" />
                      Restaurar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPurgeError(null);
                        setPurgePassword('');
                        setPurgeTarget({ entryId: item.id, title: item.title });
                      }}
                      className="btn-titanium px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-300 hover:border-rose-500/40"
                    >
                      Borrar definitivo
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : activeEntries.length === 0 ? (
        /* GUIDED EMPTY STATE: 1-Click Templates so saving passwords is effortless */
        <div className="flex-1 overflow-y-auto p-10 flex items-center justify-center">
          <div className="max-w-2xl w-full space-y-6">
            <div>
              <span className="text-[11px] uppercase tracking-[0.18em] text-brass-400 font-semibold">
                Tu caja fuerte está lista
              </span>
              <h2 className="font-display text-3xl font-bold text-ivory-100 mt-1">
                ¿Qué quieres guardar primero?
              </h2>
              <p className="text-sm text-slate-400 mt-1.5">
                Elige una plantilla rápida para empezar en 5 segundos. Todo se cifra automáticamente
                en tu disco.
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
              {QUICK_TEMPLATES.map((tpl) => (
                <TiltCard3D
                  key={tpl.title}
                  onClick={() => setModalState({ mode: 'new', preset: tpl.preset })}
                  className="tactile-panel p-4 rounded-2xl hover:border-brass-500/40 text-left cursor-pointer group space-y-2.5"
                >
                  <div className="w-10 h-10 rounded-xl tactile-slot flex items-center justify-center group-hover:border-brass-500/30 transition">
                    {tpl.icon}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-ivory-100">{tpl.title}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{tpl.desc}</div>
                  </div>
                </TiltCard3D>
              ))}
            </div>

            {!summary.recovery?.enabled && (
              <div className="p-4 rounded-2xl bg-vault-900/70 border border-brass-500/25 flex items-center justify-between gap-4">
                <div className="text-xs text-slate-300">
                  <strong className="text-brass-300 block mb-0.5">
                    Consejo de seguridad (opcional):
                  </strong>
                  Cuando termines de guardar tus primeras cuentas, ve a{' '}
                  <strong className="text-ivory-100">Escudo y Respaldos</strong> para imprimir tus
                  tarjetas QR de emergencia por si algún día olvidas tu contraseña maestra.
                </div>
                <button
                  type="button"
                  onClick={() => setNav('security')}
                  className="btn-titanium px-3.5 py-2 rounded-lg text-xs font-semibold text-brass-300 shrink-0"
                >
                  Ver Escudo
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 flex min-w-0">
          {/* Entry list */}
          <div className="w-80 border-r border-vault-800 bg-vault-950/60 flex flex-col">
            <div className="p-3.5 border-b border-white/[0.06]">
              <div className="tactile-slot rounded-lg flex items-center px-3 py-2 gap-2">
                <MagnifyingGlass size={15} weight="duotone" className="text-slate-500 shrink-0" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar cuenta, correo o etiqueta..."
                  className="w-full bg-transparent text-xs text-ivory-100 placeholder-slate-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-vault-900">
              {filteredEntries.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  No hay resultados en esta categoría.
                </div>
              ) : (
                filteredEntries.map((entry) => {
                  const active = selectedEntry?.id === entry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => setSelectedId(entry.id)}
                      className={`w-full p-3.5 text-left flex items-center gap-3 transition ${
                        active
                          ? 'bg-vault-800/80 border-l-2 border-brass-400'
                          : 'hover:bg-vault-900/70'
                      }`}
                    >
                      <ServiceBrandAvatar
                        title={entry.title}
                        url={entry.url}
                        category={entry.category}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-ivory-100 truncate">
                            {entry.title}
                          </span>
                          {entry.favorite && (
                            <Star size={13} weight="fill" className="text-brass-400 shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-slate-400 truncate">
                          {entry.username || entry.email || entry.cardHolder || entry.category}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Detail view */}
          <div className="flex-1 overflow-y-auto p-8">
            {selectedEntry ? (
              <div className="max-w-2xl space-y-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    <ServiceBrandAvatar
                      title={selectedEntry.title}
                      url={selectedEntry.url}
                      category={selectedEntry.category}
                      size="lg"
                    />
                    <div>
                      <h2 className="font-display text-2xl font-bold text-ivory-100">
                        {selectedEntry.title}
                      </h2>
                      <p className="text-xs text-slate-400">
                        Guardado el {new Date(selectedEntry.updatedAt).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleFav(selectedEntry.id)}
                      className="btn-titanium p-2 rounded-lg text-slate-300"
                      title="Favorita"
                    >
                      <Star
                        size={16}
                        weight={selectedEntry.favorite ? 'fill' : 'duotone'}
                        className={selectedEntry.favorite ? 'text-brass-400' : ''}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalState({ mode: 'edit', entry: selectedEntry })}
                      className="btn-titanium px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5"
                    >
                      <PencilSimple size={15} weight="duotone" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmTrashEntry(selectedEntry)}
                      className="btn-titanium p-2 rounded-lg text-slate-400 hover:text-rose-400"
                      title="Mover a la Papelera"
                    >
                      <Trash size={16} weight="duotone" />
                    </button>
                  </div>
                </div>

                {selectedEntry.category === 'card' && (
                  <div className="py-2">
                    <Card3D
                      title={selectedEntry.title}
                      cardHolder={selectedEntry.cardHolder}
                      cardNumber={selectedEntry.cardNumber}
                      cardExpiry={selectedEntry.cardExpiry}
                      cardCvv={selectedEntry.cardCvv}
                      blur={shouldBlur}
                      onCopy={handleCopy}
                      copiedField={copiedField}
                    />
                  </div>
                )}

                <div className="tactile-panel rounded-2xl divide-y divide-white/[0.06] overflow-hidden">
                  {selectedEntry.username && (
                    <DetailRow
                      label="Usuario / Correo"
                      value={selectedEntry.username}
                      copied={copiedField === 'username'}
                      onCopy={() => handleCopy('username', selectedEntry.username)}
                    />
                  )}

                  {selectedEntry.password && (
                    <div className="p-4 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
                          Contraseña
                        </span>
                        <span
                          className={`text-sm font-mono text-ivory-100 block mt-0.5 break-all transition ${
                            shouldBlur ? 'blur-md select-none' : ''
                          }`}
                        >
                          {revealedIds[selectedEntry.id]
                            ? selectedEntry.password
                            : '••••••••••••••••••••'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((prev) => ({
                              ...prev,
                              [selectedEntry.id]: !prev[selectedEntry.id],
                            }))
                          }
                          className="btn-titanium p-2 rounded-lg text-slate-300"
                          title="Mostrar / Ocultar"
                        >
                          {revealedIds[selectedEntry.id] ? (
                            <EyeSlash size={17} weight="duotone" />
                          ) : (
                            <Eye size={17} weight="duotone" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy('password', selectedEntry.password)}
                          className="px-3.5 py-2 rounded-lg bg-brass-500/15 hover:bg-brass-500/25 border border-brass-500/35 text-xs font-bold text-brass-300 flex items-center gap-1.5"
                        >
                          <Copy size={15} weight="duotone" />
                          {copiedField === 'password' ? '¡Copiada!' : 'Copiar'}
                        </button>
                      </div>
                    </div>
                  )}

                  {selectedEntry.totpSecret && (
                    <TotpRow
                      secret={selectedEntry.totpSecret}
                      blur={shouldBlur}
                      copied={copiedField === 'totp'}
                      onCopy={(code) => handleCopy('totp', code)}
                    />
                  )}

                  {selectedEntry.url && (
                    <DetailRow
                      label="Sitio Web"
                      value={selectedEntry.url}
                      copied={copiedField === 'url'}
                      onCopy={() => handleCopy('url', selectedEntry.url)}
                    />
                  )}
                  {selectedEntry.cardHolder && (
                    <DetailRow
                      label="Titular"
                      value={selectedEntry.cardHolder}
                      copied={copiedField === 'cardHolder'}
                      onCopy={() => handleCopy('cardHolder', selectedEntry.cardHolder)}
                    />
                  )}
                  {selectedEntry.cardNumber && (
                    <DetailRow
                      label="Número de Tarjeta"
                      value={selectedEntry.cardNumber}
                      mono
                      blur={shouldBlur}
                      copied={copiedField === 'cardNumber'}
                      onCopy={() => handleCopy('cardNumber', selectedEntry.cardNumber)}
                    />
                  )}
                  {selectedEntry.cardExpiry && (
                    <DetailRow
                      label="Vencimiento"
                      value={selectedEntry.cardExpiry}
                      mono
                      copied={copiedField === 'cardExpiry'}
                      onCopy={() => handleCopy('cardExpiry', selectedEntry.cardExpiry)}
                    />
                  )}
                  {selectedEntry.cardCvv && (
                    <DetailRow
                      label="CVV"
                      value={selectedEntry.cardCvv}
                      mono
                      blur={shouldBlur}
                      copied={copiedField === 'cardCvv'}
                      onCopy={() => handleCopy('cardCvv', selectedEntry.cardCvv)}
                    />
                  )}
                  {selectedEntry.fullName && (
                    <DetailRow
                      label="Nombre Completo"
                      value={selectedEntry.fullName}
                      copied={copiedField === 'fullName'}
                      onCopy={() => handleCopy('fullName', selectedEntry.fullName)}
                    />
                  )}
                  {selectedEntry.email && (
                    <DetailRow
                      label="Correo"
                      value={selectedEntry.email}
                      copied={copiedField === 'email'}
                      onCopy={() => handleCopy('email', selectedEntry.email)}
                    />
                  )}
                  {selectedEntry.phone && (
                    <DetailRow
                      label="Teléfono"
                      value={selectedEntry.phone}
                      copied={copiedField === 'phone'}
                      onCopy={() => handleCopy('phone', selectedEntry.phone)}
                    />
                  )}
                  {selectedEntry.documentId && (
                    <DetailRow
                      label="Documento"
                      value={selectedEntry.documentId}
                      mono
                      blur={shouldBlur}
                      copied={copiedField === 'documentId'}
                      onCopy={() => handleCopy('documentId', selectedEntry.documentId)}
                    />
                  )}
                  {selectedEntry.notes && (
                    <div className="p-4">
                      <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block mb-1">
                        Notas Privadas
                      </span>
                      <p
                        className={`text-sm text-ivory-200 whitespace-pre-wrap ${
                          shouldBlur ? 'blur-sm select-none' : ''
                        }`}
                      >
                        {selectedEntry.notes}
                      </p>
                    </div>
                  )}
                </div>

                {selectedEntry.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {selectedEntry.tags.map((tag) => (
                      <span
                        key={tag}
                        className="tactile-slot px-2.5 py-1 rounded-md text-xs text-slate-300"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-500 text-sm">
                Selecciona una cuenta de la lista para ver sus datos.
              </div>
            )}
          </div>
        </div>
      )}

      {modalState && (
        <EntryModal
          initialEntry={modalState.mode === 'edit' ? modalState.entry : null}
          preset={modalState.mode === 'new' ? modalState.preset : null}
          onClose={() => setModalState(null)}
          onSave={handleSaveEntry}
        />
      )}

      {/* Modal 1: Confirm Move to Trash (reversible) */}
      {confirmTrashEntry && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="tactile-panel w-full max-w-md rounded-2xl p-6 space-y-4">
            <div className="flex items-start justify-between">
              <h3 className="font-display text-lg font-bold text-ivory-100">
                ¿Mover a la Papelera?
              </h3>
              <button
                type="button"
                onClick={() => setConfirmTrashEntry(null)}
                className="text-slate-400 hover:text-ivory-100"
              >
                <X size={16} weight="bold" />
              </button>
            </div>
            <p className="text-xs text-slate-300">
              <strong className="text-ivory-100">{confirmTrashEntry.title}</strong> se moverá a la{' '}
              <strong>Papelera Segura</strong>. No se borrará definitivamente y podrás restaurarla
              cuando quieras.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmTrashEntry(null)}
                className="btn-titanium px-4 py-2 rounded-lg text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => handleMoveToTrash(confirmTrashEntry.id)}
                className="btn-brass px-4 py-2 rounded-lg font-display text-xs font-bold"
              >
                Mover a Papelera
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Master Password Required for Permanent Deletion */}
      {purgeTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmPermanentPurge}
            className="tactile-panel w-full max-w-md rounded-2xl p-6 space-y-4 border-rose-500/30"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-ivory-100 flex items-center gap-2">
                  <LockKey size={20} weight="duotone" className="text-rose-400" />
                  Confirmar borrado definitivo
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {purgeTarget.purgeAll
                    ? 'Se eliminarán permanentemente todos los elementos de la Papelera.'
                    : `Se eliminará permanentemente "${purgeTarget.title}". Esta acción no se puede deshacer.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPurgeTarget(null)}
                className="text-slate-400 hover:text-ivory-100"
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            {purgeError && (
              <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/35 text-xs text-rose-200 flex items-start gap-2">
                <Warning size={15} weight="duotone" className="text-rose-400 shrink-0 mt-0.5" />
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
              placeholder="Confirma tu contraseña maestra"
            />

            {summary.requiresKeyfile && (
              <div className="tactile-slot rounded-lg p-3 flex items-center justify-between gap-2">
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
                className="btn-titanium px-4 py-2 rounded-lg text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={purgeBusy}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-bold text-white transition"
              >
                {purgeBusy ? 'Verificando...' : 'Eliminar definitivamente'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

interface DetailRowProps {
  label: string;
  value: string;
  mono?: boolean;
  blur?: boolean;
  copied: boolean;
  onCopy: () => void;
}

const DetailRow: React.FC<DetailRowProps> = ({ label, value, mono, blur, copied, onCopy }) => (
  <div className="p-4 flex items-center justify-between gap-4">
    <div className="min-w-0">
      <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold block">
        {label}
      </span>
      <span
        className={`text-sm text-ivory-100 block mt-0.5 break-all ${mono ? 'font-mono' : ''} ${
          blur ? 'blur-md select-none' : ''
        }`}
      >
        {value}
      </span>
    </div>
    <button
      type="button"
      onClick={onCopy}
      className="btn-titanium px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-1 shrink-0"
    >
      <Copy size={14} weight="duotone" />
      {copied ? 'Copiado' : 'Copiar'}
    </button>
  </div>
);

interface TotpRowProps {
  secret: string;
  blur: boolean;
  copied: boolean;
  onCopy: (code: string) => void;
}

const TotpRow: React.FC<TotpRowProps> = ({ secret, blur, copied, onCopy }) => {
  const [totp, setTotp] = useState<TotpCodeResult | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const tick = async () => {
      try {
        const res = await window.vaultApi.generateTotp(secret);
        if (active) {
          setTotp(res);
          setErr(null);
        }
      } catch (e) {
        if (active) setErr((e as Error).message);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [secret]);

  const formattedCode = totp
    ? totp.code.length === 6
      ? `${totp.code.slice(0, 3)} ${totp.code.slice(3)}`
      : `${totp.code.slice(0, 4)} ${totp.code.slice(4)}`
    : '--- ---';
  const pct = totp ? Math.round((totp.remainingSeconds / totp.period) * 100) : 0;
  const expiring = totp ? totp.remainingSeconds <= 5 : false;

  return (
    <div className="p-4 flex items-center justify-between gap-4 bg-vault-950/50">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-cobalt-400 font-semibold">
          <DeviceMobile size={15} weight="duotone" />
          Código 2FA (cambia cada 30 s)
        </div>
        {err ? (
          <p className="text-xs text-rose-400 mt-1">{err}</p>
        ) : (
          <div className="mt-1 flex items-center gap-3">
            <span
              className={`text-xl font-mono font-bold tracking-widest ${
                expiring ? 'text-amber-400' : 'text-ivory-100'
              } ${blur ? 'blur-md select-none' : ''}`}
            >
              {formattedCode}
            </span>
            <div className="flex-1 max-w-[140px]">
              <div className="h-1.5 rounded-full bg-vault-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${
                    expiring ? 'bg-amber-400' : 'bg-cobalt-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="text-[10px] text-slate-400 font-mono">
                Quedan {totp?.remainingSeconds ?? 0}s
              </span>
            </div>
          </div>
        )}
      </div>

      {totp && (
        <button
          type="button"
          onClick={() => onCopy(totp.code)}
          className="px-3.5 py-2 rounded-lg bg-cobalt-500/15 hover:bg-cobalt-500/25 border border-cobalt-500/35 text-xs font-bold text-cobalt-400 flex items-center gap-1.5 shrink-0"
        >
          <Copy size={15} weight="duotone" />
          {copied ? '¡Copiado!' : 'Copiar 2FA'}
        </button>
      )}
    </div>
  );
};
