import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowCounterClockwise, Fire, Trash } from '@phosphor-icons/react';
import { ServiceBrandAvatar } from '../BrandMark';
import { Guilloche, SmoothScroll } from '../fx';
import type { VaultEntry } from '../../../core/types';

export const TrashView: React.FC<{
  entries: VaultEntry[];
  onRestore: (id: string) => void;
  onPurge: (target: { entryId?: string; title?: string; purgeAll?: boolean }) => void;
}> = ({ entries, onRestore, onPurge }) => (
  <SmoothScroll className="flex-1" contentClassName="p-7 pb-12" accent="#FF7084">
    <div className="max-w-3xl mx-auto space-y-5">
      <header className="tactile-panel rounded-3xl overflow-hidden p-6 flex items-end justify-between gap-4">
        <Guilloche color="#FF7084" className="absolute -right-14 -top-20 w-72 h-72" opacity={0.4} />
        <div className="relative">
          <h2 className="font-display text-3xl font-extrabold">Papelera segura</h2>
          <p className="text-[13px] text-slate-400 mt-1 max-w-md">
            Lo que borras sigue cifrado aquí. Eliminarlo para siempre exige tu contraseña maestra.
          </p>
        </div>
        {entries.length > 0 && (
          <button
            type="button"
            onClick={() => onPurge({ purgeAll: true })}
            className="relative btn-titanium px-4 py-2.5 rounded-xl text-xs font-semibold !text-coral-300 !border-coral-400/40 flex items-center gap-1.5 shrink-0"
          >
            <Fire size={15} weight="duotone" />
            Vaciar ({entries.length})
          </button>
        )}
      </header>

      {entries.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          className="py-16 flex flex-col items-center text-center"
        >
          <motion.span
            animate={{ y: [0, -10, 0], rotate: [0, -4, 4, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
            className="w-24 h-24 rounded-3xl bg-coral-400/10 border border-coral-400/25 text-coral-300 flex items-center justify-center"
          >
            <Trash size={44} weight="duotone" />
          </motion.span>
          <p className="font-display text-xl font-bold mt-5">La papelera está vacía</p>
          <p className="text-xs text-slate-400 mt-1">Cuando muevas algo aquí podrás restaurarlo en un clic.</p>
        </motion.div>
      ) : (
        <div className="space-y-2.5">
          <AnimatePresence>
            {entries.map((item, i) => (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.05 } }}
                exit={{ opacity: 0, x: 80, filter: 'blur(8px)' }}
                className="tactile-panel rounded-2xl p-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <ServiceBrandAvatar title={item.title} url={item.url} category={item.category} logo={item.logo} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{item.title}</p>
                    <p className="text-xs text-slate-400 truncate">
                      {item.username || item.email || item.category} · Eliminado el{' '}
                      {item.deletedAt ? new Date(item.deletedAt).toLocaleString() : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRestore(item.id)}
                    className="btn-titanium px-3 py-2 rounded-xl text-xs font-semibold !text-mint-300 flex items-center gap-1.5"
                  >
                    <ArrowCounterClockwise size={14} weight="bold" />
                    Restaurar
                  </button>
                  <button
                    type="button"
                    onClick={() => onPurge({ entryId: item.id, title: item.title })}
                    className="btn-titanium px-3 py-2 rounded-xl text-xs font-semibold !text-coral-300"
                  >
                    Borrar definitivo
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  </SmoothScroll>
);
