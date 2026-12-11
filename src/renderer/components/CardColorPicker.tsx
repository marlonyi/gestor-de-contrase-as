import React from 'react';
import { Check, Eyedropper } from '@phosphor-icons/react';
import { CARD_PRESETS, cardColor, cardPaint } from './cardColor';

/** Muestras de plástico para igualar el color de la tarjeta real. */
export const CardColorPicker: React.FC<{
  title: string;
  url?: string;
  value?: string;
  onChange: (color: string | undefined) => void;
}> = ({ title, url, value, onChange }) => {
  const automatic = cardColor(title, url);
  const swatch = (label: string, color: string, active: boolean, pick: () => void) => (
    <button
      key={label}
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={pick}
      className={`h-7 rounded-md flex items-center justify-center transition-transform hover:-translate-y-0.5 ${
        label === 'Automático' ? 'px-2.5 gap-1 text-[11px] font-semibold' : 'w-10'
      } ${active ? 'ring-2 ring-ivory-100 ring-offset-2 ring-offset-vault-900' : 'ring-1 ring-white/15'}`}
      style={{ background: cardPaint(color).face, color: cardPaint(color).ink }}
    >
      {label === 'Automático' ? 'Del banco' : active && <Check size={13} weight="bold" />}
    </button>
  );
  const custom = value && !CARD_PRESETS.some(([, color]) => color === value);

  return (
    <div role="group" aria-label="Color de la tarjeta" className="flex flex-wrap items-center gap-2.5">
      {swatch('Automático', automatic ?? '#262A4A', !value, () => onChange(undefined))}
      {CARD_PRESETS.map(([label, color]) => swatch(label, color, value === color, () => onChange(color)))}
      <label
        title="Otro color"
        className={`relative h-7 w-10 rounded-md flex items-center justify-center cursor-pointer focus-within:ring-2 focus-within:ring-brass-400 ${
          custom ? 'ring-2 ring-ivory-100 ring-offset-2 ring-offset-vault-900' : 'ring-1 ring-white/15 text-slate-300'
        }`}
        style={custom ? { background: value, color: cardPaint(value).ink } : undefined}
      >
        <Eyedropper size={15} weight="duotone" />
        <input
          type="color"
          aria-label="Otro color"
          value={value ?? automatic ?? '#262a4a'}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="absolute inset-0 opacity-0 cursor-pointer"
        />
      </label>
    </div>
  );
};
