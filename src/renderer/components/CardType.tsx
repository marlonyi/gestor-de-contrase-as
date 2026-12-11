/** Crédito y débito se reconocen por su material: metal dorado o esmeralda. */
import React from 'react';
import { motion } from 'motion/react';
import { Check } from '@phosphor-icons/react';
import { Guilloche } from './fx';
import { cardPaint } from './cardColor';
import type { CardType } from '../../core/types';

export const CARD_TYPE_LABEL: Record<CardType, string> = {
  credit: 'Crédito',
  debit: 'Débito',
};

export const CARD_MATERIAL: Record<CardType, { face: string; metal: string; ink: string; hint: string }> = {
  debit: {
    face: 'linear-gradient(135deg, #12644f 0%, #06211c 50%, #0f5444 100%)',
    metal: 'linear-gradient(115deg, #c9ffec 0%, #35c99a 38%, #e4fff5 55%, #1c9a73 100%)',
    ink: '#6FEBC2',
    hint: 'Usa el dinero de tu cuenta',
  },
  credit: {
    face: 'linear-gradient(135deg, #735018 0%, #231806 50%, #5e4112 100%)',
    metal: 'linear-gradient(115deg, #fff0c4 0%, #dda944 38%, #fff6d9 55%, #a9761f 100%)',
    ink: '#F7D383',
    hint: 'Compras ahora y pagas después',
  },
};

/** Tarjeta diminuta con su chip, hecha del material de su tipo. */
const Swatch: React.FC<{ type: CardType; color?: string }> = ({ type, color }) => (
  <span
    aria-hidden="true"
    className="relative inline-block w-[22px] h-[14px] rounded-[3px] -rotate-6 shadow-[0_2px_5px_rgba(0,0,0,0.6)]"
    style={{ background: color ? cardPaint(color).face : CARD_MATERIAL[type].metal }}
  >
    <span className="absolute left-[3px] top-[4px] w-[6px] h-[5px] rounded-[1px] bg-[#e9c46a]" />
    <span className="absolute right-[3px] bottom-[3px] w-[8px] h-px bg-white/60" />
  </span>
);

/** Tipo de tarjeta en las listas: la miniatura y su nombre grabado en metal. */
export const CardTypeTag: React.FC<{ type?: CardType; color?: string }> = ({ type, color }) =>
  type ? (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      <Swatch type={type} color={color} />
      <span
        className="font-display text-xs font-bold bg-clip-text text-transparent"
        style={{ backgroundImage: CARD_MATERIAL[type].metal }}
      >
        {CARD_TYPE_LABEL[type]}
      </span>
    </span>
  ) : null;

/** Selector: dos tarjetas sobre la mesa; la elegida se levanta. */
export const CardTypePicker: React.FC<{
  value?: CardType;
  onChange: (type: CardType | undefined) => void;
}> = ({ value, onChange }) => (
  <div role="group" aria-label="Tipo de tarjeta" className="grid grid-cols-2 gap-3 py-1" style={{ perspective: '900px' }}>
    {(['debit', 'credit'] as const).map((type, i) => {
      const material = CARD_MATERIAL[type];
      const active = value === type;
      const tilt = i === 0 ? 1 : -1;
      return (
        <motion.button
          key={type}
          type="button"
          aria-pressed={active}
          onClick={() => onChange(active ? undefined : type)}
          animate={{
            y: active ? -4 : 0,
            rotateY: active ? 0 : tilt * 9,
            scale: active ? 1 : 0.95,
            opacity: !value || active ? 1 : 0.5,
          }}
          whileHover={{ opacity: 1, y: -4, rotateY: 0 }}
          whileTap={{ scale: 0.93 }}
          transition={{ type: 'spring', stiffness: 320, damping: 22 }}
          className="relative h-28 overflow-hidden rounded-xl border p-3 text-left flex flex-col justify-between"
          style={{
            background: material.face,
            borderColor: active ? material.ink : 'rgba(255,255,255,0.12)',
            boxShadow: active ? `0 16px 30px -14px ${material.ink}` : '0 8px 18px -12px #000',
          }}
        >
          <Guilloche color={material.ink} className="absolute -right-10 -top-12 w-40 h-40" opacity={0.35} />
          <span className="relative flex w-full items-center justify-between">
            <span
              className="w-8 h-6 rounded-[5px] relative overflow-hidden"
              style={{ background: material.metal }}
            >
              <span className="absolute inset-x-0 top-1/2 h-px bg-black/35" />
              <span className="absolute inset-y-0 left-1/3 w-px bg-black/35" />
              <span className="absolute inset-y-0 right-1/3 w-px bg-black/35" />
            </span>
            {active && (
              <motion.span
                initial={{ scale: 0, rotate: -90 }}
                animate={{ scale: 1, rotate: 0 }}
                className="w-5 h-5 rounded-full flex items-center justify-center text-vault-950"
                style={{ background: material.metal }}
              >
                <Check size={12} weight="bold" />
              </motion.span>
            )}
          </span>
          <span className="relative">
            <span
              className="block font-display text-lg font-extrabold leading-tight bg-clip-text text-transparent"
              style={{ backgroundImage: material.metal }}
            >
              {CARD_TYPE_LABEL[type]}
            </span>
            <span className="block text-[11px] text-ivory-100/70">{material.hint}</span>
          </span>
        </motion.button>
      );
    })}
  </div>
);

/** "•••• 3801", para distinguir dos tarjetas del mismo banco. */
export const lastDigits = (cardNumber?: string): string => {
  const digits = cardNumber?.replace(/\D/g, '') ?? '';
  return digits.length >= 4 ? `•••• ${digits.slice(-4)}` : '';
};
