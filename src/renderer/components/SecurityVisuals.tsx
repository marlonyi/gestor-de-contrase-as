/** Ilustraciones animadas que explican cada capa de protección. */
import React from 'react';
import { motion } from 'motion/react';
import { Ghost, LockKey, Vault } from '@phosphor-icons/react';

/** Dos ranuras idénticas de 64 KiB: desde fuera no se distingue la real de la señuelo. */
export const TwinSlots: React.FC = () => (
  <div className="grid grid-cols-2 gap-3" aria-label="Dos ranuras cifradas idénticas">
    {[
      { name: 'Tu contraseña real', opens: 'Tus cuentas', icon: <Vault size={22} weight="duotone" />, color: '#F2C46D', delay: 0 },
      { name: 'Contraseña señuelo', opens: 'Cuentas falsas', icon: <Ghost size={22} weight="duotone" />, color: '#A394FF', delay: 2 },
    ].map((slot) => (
      <motion.div
        key={slot.name}
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 4, delay: slot.delay, repeat: Infinity, ease: 'easeInOut' }}
        className="tactile-slot rounded-2xl p-4"
        style={{ borderColor: `${slot.color}50` }}
      >
        <div className="flex items-center justify-between" style={{ color: slot.color }}>
          {slot.icon}
          <span className="text-[10px] font-mono text-slate-500">64 KiB</span>
        </div>
        <div className="grid grid-cols-12 gap-[3px] my-3" aria-hidden="true">
          {Array.from({ length: 36 }, (_, i) => (
            <motion.span
              key={i}
              className="h-1.5 rounded-[1px]"
              style={{ background: slot.color }}
              animate={{ opacity: [0.15, 0.7, 0.15] }}
              transition={{ duration: 2.4, delay: ((i * 7) % 36) / 15, repeat: Infinity }}
            />
          ))}
        </div>
        <p className="text-xs font-semibold">{slot.name}</p>
        <p className="text-[11px] text-slate-400">Abre: {slot.opens}</p>
      </motion.div>
    ))}
  </div>
);

/** Rejilla de píxeles donde los bits ocultos del archivo cifrado se van encendiendo. */
export const PixelStego: React.FC = () => (
  <div className="relative tactile-slot rounded-2xl p-3 overflow-hidden" aria-label="Datos ocultos en los píxeles de una foto">
    <div className="grid gap-[3px]" style={{ gridTemplateColumns: 'repeat(32, 1fr)' }} aria-hidden="true">
      {Array.from({ length: 32 * 7 }, (_, i) => {
        const x = i % 32;
        const y = Math.floor(i / 32);
        const hidden = (x * 7 + y * 13) % 11 === 0;
        return (
          <span
            key={i}
            className="relative aspect-square rounded-[2px]"
            style={{ background: `hsl(${225 + x * 4 - y * 6} 55% ${18 + y * 4}%)` }}
          >
            {hidden && (
              <motion.span
                className="absolute inset-0 rounded-[2px] bg-brass-300"
                animate={{ opacity: [0, 1, 0] }}
                transition={{ duration: 2.2, delay: x / 14, repeat: Infinity, repeatDelay: 0.8 }}
              />
            )}
          </span>
        );
      })}
    </div>
    <span className="absolute bottom-2 right-2 flex items-center gap-1.5 rounded-full bg-vault-950/90 border border-brass-400/40 px-2.5 py-1 text-[10px] font-semibold text-brass-300">
      <LockKey size={12} weight="duotone" /> Tu bóveda, cifrada, en los bits menos visibles
    </span>
  </div>
);
