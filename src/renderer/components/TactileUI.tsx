import React from 'react';

interface TactileInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  mono?: boolean;
  rightSlot?: React.ReactNode;
}

export const TactileInput: React.FC<TactileInputProps> = ({
  label,
  mono,
  rightSlot,
  className = '',
  ...props
}) => (
  <div className={`space-y-1.5 ${className}`}>
    <label className="etched-label block pl-0.5">{label}</label>
    <div className="tactile-slot rounded-lg flex items-center px-3.5 py-2.5 gap-2">
      <input
        {...props}
        className={`w-full bg-transparent text-sm text-ivory-100 placeholder-slate-500/80 focus:outline-none ${
          mono ? 'font-mono tracking-wide' : 'font-sans'
        }`}
      />
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  </div>
);

interface TactileTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
}

export const TactileTextarea: React.FC<TactileTextareaProps> = ({
  label,
  className = '',
  ...props
}) => (
  <div className={`space-y-1.5 ${className}`}>
    <label className="etched-label block pl-0.5">{label}</label>
    <div className="tactile-slot rounded-lg px-3.5 py-2.5">
      <textarea
        {...props}
        className="w-full bg-transparent text-sm text-ivory-100 placeholder-slate-500/80 focus:outline-none resize-none"
      />
    </div>
  </div>
);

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
}) => (
  <div className="space-y-2">
    <div className="flex items-center justify-between">
      <span className="etched-label">{label}</span>
      <span className="text-xs font-mono font-semibold text-brass-300">{valueLabel}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="tactile-range"
    />
  </div>
);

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
  <button
    type="button"
    onClick={onClick}
    className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 border transition ${
      active
        ? 'bg-brass-500/15 border-brass-400/50 text-brass-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
        : 'bg-vault-950 border-white/[0.08] text-slate-400 hover:text-ivory-100'
    }`}
  >
    <span
      className={`w-1.5 h-1.5 rounded-full transition-colors ${
        active ? 'bg-brass-400 shadow-[0_0_6px_rgba(227,186,102,0.8)]' : 'bg-slate-600'
      }`}
    />
    {label}
  </button>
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
    <div className="min-w-0">
      <span className="text-xs font-semibold text-ivory-100 block group-hover:text-brass-300 transition">
        {title}
      </span>
      {description && <span className="text-[11px] text-slate-400 block mt-0.5">{description}</span>}
    </div>

    <div
      className={`w-12 h-6 rounded-full p-0.5 transition-all shrink-0 border flex items-center ${
        checked
          ? 'bg-brass-500/20 border-brass-400/60 shadow-[inset_0_2px_6px_rgba(0,0,0,0.6)]'
          : 'bg-vault-950 border-white/10 shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)]'
      }`}
    >
      <div
        className={`w-5 h-5 rounded-full transition-transform duration-200 flex items-center justify-center ${
          checked
            ? 'translate-x-6 bg-gradient-to-b from-brass-300 to-brass-500 shadow-[0_0_10px_rgba(227,186,102,0.6)]'
            : 'translate-x-0 bg-gradient-to-b from-slate-500 to-slate-700'
        }`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${checked ? 'bg-vault-950' : 'bg-vault-900/60'}`}
        />
      </div>
    </div>
  </button>
);

/**
 * #5 — Subtle 3D Specular Tilt wrapper for Quick-Start template cards and Shamir QR cards.
 */
interface TiltCard3DProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

export const TiltCard3D: React.FC<TiltCard3DProps> = ({ children, className = '', onClick }) => {
  const [style, setStyle] = React.useState<React.CSSProperties>({});
  const [glow, setGlow] = React.useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 10;
    const ry = (px - 0.5) * 12;
    setStyle({
      transform: `perspective(850px) rotateX(${rx}deg) rotateY(${ry}deg) translateZ(4px)`,
    });
    setGlow({ x: Math.round(px * 100), y: Math.round(py * 100), active: true });
  };

  const handleLeave = () => {
    setStyle({ transform: 'perspective(850px) rotateX(0deg) rotateY(0deg) translateZ(0px)' });
    setGlow((g) => ({ ...g, active: false }));
  };

  return (
    <div
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={style}
      className={`relative overflow-hidden transition-transform duration-200 ease-out will-change-transform ${className}`}
    >
      <div
        className="no-print pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{
          opacity: glow.active ? 1 : 0,
          background: `radial-gradient(circle at ${glow.x}% ${glow.y}%, rgba(227,186,102,0.14), transparent 60%)`,
        }}
      />
      {children}
    </div>
  );
};
