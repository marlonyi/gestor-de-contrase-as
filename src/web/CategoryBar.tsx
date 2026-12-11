/** Menú inferior del celular: las categorías como el frente metálico de las cajillas. */
import React from 'react';
import { motion } from 'motion/react';
import { CreditCard, IdentificationCard, Key, NotePencil, Vault } from '@phosphor-icons/react';
import type { VaultEntry } from '../core/types';

export type Filter = 'all' | 'favorite' | VaultEntry['category'];

const ITEMS: Array<{ id: Filter; label: string; icon: typeof Vault }> = [
  { id: 'all', label: 'Todo', icon: Vault },
  { id: 'card', label: 'Tarjetas', icon: CreditCard },
  { id: 'login', label: 'Cuentas', icon: Key },
  { id: 'note', label: 'Notas', icon: NotePencil },
  { id: 'identity', label: 'Docs', icon: IdentificationCard },
];

export const matchesFilter = (entry: VaultEntry, filter: Filter): boolean =>
  filter === 'all' || (filter === 'favorite' ? Boolean(entry.favorite) : entry.category === filter);

export const CategoryBar: React.FC<{
  entries: VaultEntry[];
  value: Filter;
  onChange: (filter: Filter) => void;
}> = ({ entries, value, onChange }) => (
  <nav
    aria-label="Categorías"
    className="fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-6 bg-gradient-to-t from-vault-950 via-vault-950/90 to-transparent"
  >
    <div className="mx-auto flex max-w-md gap-1 rounded-2xl border border-white/10 bg-gradient-to-b from-[#222a42] to-[#111625] p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_14px_30px_-10px_#000]">
      {ITEMS.map(({ id, label, icon: Icon }) => {
        const count = entries.filter((entry) => matchesFilter(entry, id)).length;
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(id)}
            className={`relative flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl transition-colors active:scale-95 ${
              active ? 'text-vault-950' : 'text-slate-300'
            }`}
          >
            {/* La placa dorada se desliza hasta la categoría elegida */}
            {active && (
              <motion.span
                layoutId="category-plate"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-xl bg-gradient-to-br from-brass-300 to-brass-500 shadow-[0_8px_18px_-8px_rgba(242,196,109,0.9)]"
              />
            )}
            <span className="relative">
              <Icon size={22} weight={active ? 'fill' : 'duotone'} />
              {count > 0 && (
                <span
                  className={`absolute -right-3 -top-1.5 min-w-[16px] rounded-full px-1 text-center font-mono text-[10px] font-bold leading-4 ${
                    active ? 'bg-vault-950 text-brass-300' : 'bg-black/60 text-ivory-100'
                  }`}
                >
                  {count}
                </span>
              )}
            </span>
            <span className="relative text-[11px] font-semibold leading-none">{label}</span>
          </button>
        );
      })}
    </div>
  </nav>
);
