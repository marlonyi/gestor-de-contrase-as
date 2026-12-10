import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ClipboardText,
  CreditCard,
  Heartbeat,
  IdentificationCard,
  Key,
  LockKey,
  NotePencil,
  Plus,
  ShieldCheck,
  Star,
  Trash,
  Usb,
  Vault,
} from '@phosphor-icons/react';
import { AegisEmblem } from '../BrandMark';
import type { VaultHeaderSummary } from '../../../../electron/ipcHandlers';
import type { EntryCategory, VaultEntry } from '../../../core/types';

export type NavSection = 'all' | 'favorites' | EntryCategory | 'trash' | 'health' | 'security';

export const SECTION_TITLES: Record<NavSection, string> = {
  all: 'Todo',
  favorites: 'Favoritas',
  login: 'Cuentas y webs',
  card: 'Tarjetas',
  note: 'Notas privadas',
  identity: 'Documentos',
  trash: 'Papelera',
  health: 'Salud de claves',
  security: 'Escudo y respaldos',
};

interface SidebarProps {
  nav: NavSection;
  onNavigate: (nav: NavSection) => void;
  onNew: () => void;
  onLock: () => void;
  summary: VaultHeaderSummary;
  activeEntries: VaultEntry[];
  trashCount: number;
  clipboardCountdown: number;
  clipboardTotal: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  nav,
  onNavigate,
  onNew,
  onLock,
  summary,
  activeEntries,
  trashCount,
  clipboardCountdown,
  clipboardTotal,
}) => {
  const count = (cat: EntryCategory) => activeEntries.filter((e) => e.category === cat).length;

  const library = [
    { id: 'all', icon: Vault, color: '#F2C46D', badge: activeEntries.length },
    { id: 'favorites', icon: Star, color: '#FFE3A8', badge: activeEntries.filter((e) => e.favorite).length },
    { id: 'login', icon: Key, color: '#4FE0B5', badge: count('login') },
    { id: 'card', icon: CreditCard, color: '#A394FF', badge: count('card') },
    { id: 'note', icon: NotePencil, color: '#7DD3FC', badge: count('note') },
    { id: 'identity', icon: IdentificationCard, color: '#F9A8D4', badge: count('identity') },
  ] as const;

  const tools = [
    { id: 'health', icon: Heartbeat, color: '#4FE0B5', badge: 0 },
    { id: 'security', icon: ShieldCheck, color: '#F2C46D', badge: 0 },
    { id: 'trash', icon: Trash, color: '#FF7084', badge: trashCount },
  ] as const;

  const renderItem = (item: (typeof library)[number] | (typeof tools)[number]) => {
    const Icon = item.icon;
    const active = nav === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onNavigate(item.id)}
        aria-current={active ? 'page' : undefined}
        className={`relative w-full px-3 py-[7px] rounded-xl text-[13px] font-medium flex items-center gap-3 transition-colors ${
          active ? 'text-ivory-100' : 'text-slate-400 hover:text-ivory-100 hover:bg-white/[0.035]'
        }`}
      >
        {active && (
          <motion.span
            layoutId="nav-pill"
            transition={{ type: 'spring', stiffness: 440, damping: 36 }}
            className="absolute inset-0 rounded-xl border"
            style={{
              background: `linear-gradient(90deg, ${item.color}2b, ${item.color}08)`,
              borderColor: `${item.color}45`,
            }}
          />
        )}
        <span className="relative" style={{ color: active ? item.color : undefined }}>
          <Icon size={18} weight={active ? 'fill' : 'duotone'} />
        </span>
        <span className="relative flex-1 text-left">{SECTION_TITLES[item.id]}</span>
        {item.id === 'security' && !summary.recovery?.enabled && (
          <span
            className="relative w-2 h-2 rounded-full bg-brass-400 animate-pulse"
            title="Te recomendamos crear tus tarjetas QR de emergencia"
          />
        )}
        {item.badge > 0 && (
          <span className="relative text-[10px] font-mono text-slate-500">{item.badge}</span>
        )}
      </button>
    );
  };

  return (
    <aside className="no-print w-60 shrink-0 bg-vault-900/80 border-r border-white/[0.06] flex flex-col p-3.5 gap-3 min-h-0">
      <div className="flex items-center gap-2.5 px-1">
        <AegisEmblem className="w-9 h-9 shrink-0" />
        <div className="min-w-0">
          <p className="font-display text-[15px] font-bold leading-tight truncate">{summary.vaultName}</p>
          <p className="text-[11px] text-mint-300 flex items-center gap-1">
            {summary.requiresKeyfile ? (
              <>
                <Usb size={12} weight="duotone" /> Clave + USB
              </>
            ) : (
              'Cifrada en tu disco'
            )}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onNew}
        className="btn-brass w-full py-2.5 rounded-xl font-display text-sm font-bold flex items-center justify-center gap-2 shrink-0"
      >
        <Plus size={16} weight="bold" />
        Guardar contraseña
      </button>

      <nav className="flex-1 min-h-0 overflow-y-auto space-y-0.5">
        {library.map(renderItem)}
        <p className="etched-label px-3 pt-3 pb-1">Protección</p>
        {tools.map(renderItem)}
      </nav>

      <AnimatePresence>
        {clipboardCountdown > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="relative overflow-hidden rounded-xl border border-brass-500/35 bg-brass-500/10 px-3 py-2 text-xs text-brass-300 flex items-center gap-2"
          >
            <ClipboardText size={16} weight="duotone" />
            <span className="flex-1">Se borra en</span>
            <span className="font-mono font-semibold">{clipboardCountdown}s</span>
            <motion.span
              className="absolute left-0 bottom-0 h-[2px] w-full bg-brass-400 origin-left"
              animate={{ scaleX: Math.min(1, clipboardCountdown / Math.max(1, clipboardTotal)) }}
              transition={{ duration: 1, ease: 'linear' }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={onLock}
        className="btn-titanium w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shrink-0"
      >
        <LockKey size={16} weight="duotone" />
        Cerrar caja fuerte
        <kbd className="text-[9px] font-mono text-slate-500 border border-white/10 rounded px-1">Ctrl L</kbd>
      </button>
    </aside>
  );
};
