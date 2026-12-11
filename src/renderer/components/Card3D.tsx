import React, { useState } from 'react';
import { ArrowsClockwise, Copy, Eye, EyeSlash } from '@phosphor-icons/react';
import { siMastercard, siVisa } from 'simple-icons';
import { Guilloche } from './fx';
import { CARD_MATERIAL, CARD_TYPE_LABEL } from './CardType';
import { cardPaint } from './cardColor';
import type { CardType } from '../../core/types';

interface Card3DProps {
  title: string;
  cardType?: CardType;
  /** Color real de la tarjeta. */
  color?: string;
  cardHolder?: string;
  cardNumber?: string;
  cardExpiry?: string;
  cardCvv?: string;
  blur: boolean;
  onCopy: (label: string, value?: string) => void;
  copiedField: string | null;
}

function formatCardNumber(raw?: string, reveal = false): string {
  if (!raw) return '•••• •••• •••• ••••';
  const digits = raw.replace(/\s+/g, '');
  if (!reveal) {
    const last4 = digits.slice(-4);
    return `•••• •••• •••• ${last4.padStart(4, '•')}`;
  }
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

function detectNetwork(title: string, number?: string): 'visa' | 'mastercard' | null {
  const hay = `${title} ${number ?? ''}`.toLowerCase();
  const clean = (number ?? '').replace(/\D/g, '');
  if (hay.includes('visa') || clean.startsWith('4')) return 'visa';
  if (hay.includes('master') || /^5[1-5]/.test(clean) || /^2[2-7]/.test(clean)) return 'mastercard';
  return null;
}

export const Card3D: React.FC<Card3DProps> = ({
  title,
  cardType,
  color,
  cardHolder,
  cardNumber,
  cardExpiry,
  cardCvv,
  blur,
  onCopy,
  copiedField,
}) => {
  const [flipped, setFlipped] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const network = detectNetwork(title, cardNumber);
  const material = cardType ? CARD_MATERIAL[cardType] : null;
  const paint = color ? cardPaint(color) : null;
  /** Texto legible sobre el color de la tarjeta. */
  const ink = paint ? { color: paint.ink } : undefined;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 14,
      ry: (px - 0.5) * 16,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  return (
    <div className="space-y-3">
      <div
        className="w-full max-w-[400px] h-[236px] mx-auto cursor-pointer select-none"
        style={{ perspective: '1100px' }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={() => setFlipped((f) => !f)}
      >
        <div
          className="relative w-full h-full transition-transform duration-700"
          style={{
            transformStyle: 'preserve-3d',
            transform: `rotateX(${tilt.rx}deg) rotateY(${flipped ? 180 + tilt.ry : tilt.ry}deg)`,
            transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* FRONT FACE */}
          <div
            className="absolute inset-0 rounded-2xl p-6 flex flex-col justify-between overflow-hidden border border-brass-400/35 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.8)]"
            style={{
              backfaceVisibility: 'hidden',
              background:
                paint?.face ?? material?.face ?? 'linear-gradient(135deg, #262a4a 0%, #0d0f1c 52%, #231d3d 100%)',
            }}
          >
            <Guilloche className="absolute -right-20 -top-16 w-[320px] h-[320px]" color={paint?.ink ?? material?.ink ?? '#A394FF'} opacity={paint ? 0.14 : 0.22} />
            {/* Lámina holográfica que gira con el cursor */}
            <div
              className={`pointer-events-none absolute inset-0 mix-blend-color-dodge ${paint || material ? 'opacity-10' : 'opacity-30'}`}
              style={{
                background: `conic-gradient(from ${tilt.gx * 3.6}deg at ${tilt.gx}% ${tilt.gy}%, transparent, #4fe0b5 70deg, #a394ff 130deg, #ff7084 190deg, #f2c46d 250deg, transparent 320deg)`,
              }}
            />
            {/* Dynamic specular sheen following mouse */}
            <div
              className="pointer-events-none absolute inset-0 opacity-45 transition-opacity"
              style={{
                background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(243,217,155,0.28), transparent 55%)`,
              }}
            />

            {/* Top row: EMV Gold Chip + Network Logo */}
            <div className="relative z-10 flex items-start justify-between">
              <div className="flex items-center gap-3">
                {/* Metallic EMV chip */}
                <div className="w-11 h-8 rounded-md bg-gradient-to-br from-brass-300 via-brass-500 to-brass-600 border border-brass-300/60 shadow-inner relative overflow-hidden">
                  <div className="absolute inset-x-0 top-1/2 h-px bg-vault-950/40" />
                  <div className="absolute inset-y-0 left-1/3 w-px bg-vault-950/40" />
                  <div className="absolute inset-y-0 right-1/3 w-px bg-vault-950/40" />
                </div>
                <div className="min-w-0">
                  <span className="etched-label text-brass-300/80 block truncate max-w-[160px]" style={ink}>
                    {title}
                  </span>
                  {cardType && (
                    <span
                      className="block font-display text-sm font-extrabold uppercase tracking-[0.2em] bg-clip-text text-transparent"
                      style={{ backgroundImage: paint ? `linear-gradient(${paint.ink}, ${paint.ink})` : CARD_MATERIAL[cardType].metal }}
                    >
                      {CARD_TYPE_LABEL[cardType]}
                    </span>
                  )}
                </div>
              </div>

              {network === 'visa' && (
                <svg viewBox="0 0 24 24" width={38} height={24} fill={paint?.ink ?? '#E2DDD3'}>
                  <path d={siVisa.path} />
                </svg>
              )}
              {network === 'mastercard' && (
                <svg viewBox="0 0 24 24" width={36} height={24} fill={paint?.ink ?? '#E3BA66'}>
                  <path d={siMastercard.path} />
                </svg>
              )}
            </div>

            {/* Card Number */}
            <div className="relative z-10 my-2">
              <p
                className={`font-mono text-base min-[380px]:text-lg tracking-[0.18em] text-ivory-100 drop-shadow ${
                  blur ? 'blur-md' : ''
                }`}
                style={ink}
              >
                {formatCardNumber(cardNumber, revealed)}
              </p>
            </div>

            {/* Bottom row: Holder + Expiry */}
            <div className="relative z-10 flex items-end justify-between">
              <div className="min-w-0 pr-3">
                <span className="etched-label text-[9px] block" style={ink}>Titular</span>
                <span className="text-xs font-display font-semibold tracking-wider text-ivory-100 uppercase truncate block" style={ink}>
                  {cardHolder || 'TITULAR'}
                </span>
              </div>
              <div className="text-right shrink-0">
                <span className="etched-label text-[9px] block" style={ink}>Vence</span>
                <span className="text-xs font-mono font-semibold text-brass-300" style={ink}>
                  {cardExpiry || '••/••'}
                </span>
              </div>
            </div>
          </div>

          {/* BACK FACE (CVV & Magnetic Strip) */}
          <div
            className="absolute inset-0 rounded-2xl py-5 flex flex-col justify-between overflow-hidden border border-brass-400/35 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.8)]"
            style={{
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
              background: 'linear-gradient(135deg, #101622 0%, #192233 100%)',
            }}
          >
            {/* Magnetic stripe */}
            <div className="w-full h-11 bg-black/85 border-y border-white/[0.06]" />

            {/* Signature & CVV strip */}
            <div className="px-6 flex items-center gap-3">
              <div className="flex-1 h-9 rounded bg-ivory-200/15 border border-white/10 flex items-center px-3">
                <span className="text-[10px] font-mono text-slate-400 italic">
                  TARJETA SEGURA AEGISVAULT
                </span>
              </div>
              <div className="px-3.5 py-2 rounded bg-vault-950 border border-brass-400/40 text-center min-w-[72px]">
                <span className="etched-label text-[8px] block">CVV</span>
                <span
                  className={`font-mono text-sm font-bold text-brass-300 ${blur ? 'blur-md' : ''}`}
                >
                  {revealed ? cardCvv || '---' : '•••'}
                </span>
              </div>
            </div>

            <div className="px-6 flex items-center justify-between text-[10px] font-mono text-slate-500">
              <span>CIFRADO AES-256-GCM</span>
              <span>CLIC PARA VOLTEAR</span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick tactile card action bar */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          className="btn-titanium px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5"
        >
          <ArrowsClockwise size={14} weight="duotone" className="text-brass-400" />
          {flipped ? 'Ver frente' : 'Voltear (ver CVV)'}
        </button>
        <button
          type="button"
          onClick={() => setRevealed((r) => !r)}
          className="btn-titanium px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5"
        >
          {revealed ? <EyeSlash size={14} weight="duotone" /> : <Eye size={14} weight="duotone" />}
          {revealed ? 'Ocultar' : 'Revelar'}
        </button>
        {cardNumber && (
          <button
            type="button"
            onClick={() => onCopy('cardNumber', cardNumber)}
            className="btn-titanium px-3 py-1.5 rounded-lg text-xs font-medium text-brass-300 flex items-center gap-1.5"
          >
            <Copy size={14} weight="duotone" />
            {copiedField === 'cardNumber' ? '¡Copiado!' : 'Copiar n.º'}
          </button>
        )}
      </div>
    </div>
  );
};
