import React, { useId } from 'react';
import { motion } from 'motion/react';
import { Check } from '@phosphor-icons/react';

interface TactileInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  mono?: boolean;
  icon?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export const TactileInput: React.FC<TactileInputProps> = ({
  label,
  mono,
  icon,
  rightSlot,
  className = '',
  placeholder,
  ...props
}) => {
  const id = useId();
  return (
    <div className={className}>
      <div className="tactile-slot field-shell rounded-xl flex items-center px-3.5 gap-3 group">
        {icon && (
          <span className="text-slate-500 group-focus-within:text-brass-400 transition-colors shrink-0">
            {icon}
          </span>
        )}
        <div className="relative flex-1 min-w-0">
          <input
            {...props}
            id={id}
            placeholder={placeholder || ' '}
            className={`field-input ${mono ? 'font-mono tracking-wide' : ''}`}
          />
          <label htmlFor={id} className="field-label">
            {label}
          </label>
        </div>
        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
    </div>
  );
};

interface TactileTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
}

export const TactileTextarea: React.FC<TactileTextareaProps> = ({
  label,
  className = '',
  placeholder,
  ...props
}) => {
  const id = useId();
  return (
    <div className={className}>
      <div className="tactile-slot field-shell rounded-xl px-3.5">
        <div className="relative">
          <textarea
            {...props}
            id={id}
            placeholder={placeholder || ' '}
            className="field-input resize-none"
          />
          <label htmlFor={id} className="field-label">
            {label}
          </label>
        </div>
      </div>
    </div>
  );
};

interface TactileSliderProps {
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
}

export const TactileSlider: React.FC<TactileSliderProps> = ({
  label,
  valueLabel,
  min,
  max,
  step = 1,
  value,
  onChange,
}) => {
  const id = useId();
  const fill = max > min ? ((value - min) / (max - min)) * 100 : 100;
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="etched-label">
          {label}
        </label>
        <motion.span
          key={valueLabel}
          initial={{ y: -6, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="text-xs font-mono font-semibold text-brass-300 whitespace-nowrap"
        >
          {valueLabel}
        </motion.span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="tactile-range"
        style={{ '--fill': `${fill}%` } as React.CSSProperties}
      />
    </div>
  );
};

interface TactileChipToggleProps {
  active: boolean;
  label: string;
  onClick: () => void;
}

export const TactileChipToggle: React.FC<TactileChipToggleProps> = ({
  active,
  label,
  onClick,
}) => (
  <motion.button
    type="button"
    aria-pressed={active}
    whileTap={{ scale: 0.92 }}
    onClick={onClick}
    className={`px-3 py-1.5 rounded-full text-xs font-mono flex items-center gap-1.5 border transition-colors ${
      active
        ? 'bg-brass-500/15 border-brass-400/60 text-brass-300'
        : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-ivory-100'
    }`}
  >
    <motion.span
      initial={false}
      animate={{ width: active ? 12 : 0, opacity: active ? 1 : 0 }}
      className="overflow-hidden inline-flex"
    >
      <Check size={12} weight="bold" />
    </motion.span>
    {label}
  </motion.button>
);

interface TactileSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  title: string;
  description?: string;
}

export const TactileSwitch: React.FC<TactileSwitchProps> = ({
  checked,
  onChange,
  title,
  description,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="w-full flex items-center justify-between gap-4 text-left group"
  >
    <span className="min-w-0">
      <span className="text-[13px] font-semibold text-ivory-100 block group-hover:text-brass-300 transition-colors">
        {title}
      </span>
      {description && <span className="text-[11px] text-slate-400 block mt-0.5">{description}</span>}
    </span>

    <span
      className={`w-12 h-7 rounded-full p-[3px] shrink-0 border flex transition-colors duration-300 ${
        checked
          ? 'justify-end bg-gradient-to-r from-brass-600 to-brass-400 border-brass-300/60 shadow-[0_0_20px_-4px_rgba(242,196,109,0.7)]'
          : 'justify-start bg-vault-950 border-white/10'
      }`}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 600, damping: 32 }}
        className={`w-5 h-5 rounded-full ${checked ? 'bg-vault-950' : 'bg-slate-500'}`}
      />
    </span>
  </button>
);
