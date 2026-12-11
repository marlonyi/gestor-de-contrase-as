import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Bank,
  CreditCard,
  EnvelopeSimple,
  GlobeHemisphereWest,
  IdentificationCard,
  NotePencil,
  QrCode,
} from '@phosphor-icons/react';
import { Guilloche, SmoothScroll, SpotlightCard, rise, stagger } from '../fx';
import { LogoRibbon } from '../LogoRibbon';
import type { EntryPreset } from '../EntryModal';

const TEMPLATES: Array<{
  title: string;
  desc: string;
  icon: typeof Bank;
  color: string;
  preset: EntryPreset;
}> = [
  { title: 'Correo electrónico', desc: 'Gmail, Outlook, Proton', icon: EnvelopeSimple, color: '#F2C46D', preset: { category: 'login', title: 'Gmail', url: 'https://mail.google.com', tags: ['correo'] } },
  { title: 'Cuenta bancaria', desc: 'Banca en línea y apps', icon: Bank, color: '#4FE0B5', preset: { category: 'login', title: 'Mi banco', tags: ['banco'] } },
  { title: 'Red social o web', desc: 'Instagram, GitHub, Netflix', icon: GlobeHemisphereWest, color: '#7DD3FC', preset: { category: 'login', title: '', tags: ['web'] } },
  { title: 'Tarjeta de débito o crédito', desc: 'Número, vencimiento y CVV', icon: CreditCard, color: '#A394FF', preset: { category: 'card', title: 'Tarjeta principal', tags: ['finanzas'] } },
  { title: 'Nota privada', desc: 'Claves Wi-Fi, frases semilla', icon: NotePencil, color: '#FF9F7A', preset: { category: 'note', title: 'Nota confidencial', tags: ['privado'] } },
  { title: 'Documento de identidad', desc: 'Pasaporte, cédula, datos', icon: IdentificationCard, color: '#F9A8D4', preset: { category: 'identity', title: 'Mis datos personales', tags: ['personal'] } },
];

export const EmptyVault: React.FC<{
  showRecoveryTip: boolean;
  onPick: (preset: EntryPreset) => void;
  onOpenSecurity: () => void;
}> = ({ showRecoveryTip, onPick, onOpenSecurity }) => (
  <SmoothScroll className="flex-1" contentClassName="p-8 pb-12 relative">
    <motion.div variants={stagger} initial="hidden" animate="show" className="max-w-3xl mx-auto space-y-6">
      <motion.header variants={rise} className="relative">
        <Guilloche className="absolute -right-10 -top-20 w-72 h-72" opacity={0.35} />
        <h2 className="relative font-display text-3xl font-bold">¿Qué quieres guardar?</h2>
      </motion.header>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
        {TEMPLATES.map((tpl) => {
          const Icon = tpl.icon;
          return (
            <motion.div key={tpl.title} variants={rise} className="flex">
              <SpotlightCard
                accent={tpl.color}
                tilt={14}
                onClick={() => onPick(tpl.preset)}
                className="tactile-panel w-full p-5 rounded-3xl text-left"
              >
                <ArrowUpRight
                  size={16}
                  weight="bold"
                  className="absolute right-4 top-4 text-slate-600 group-hover:text-ivory-100 group-hover:translate-x-1 group-hover:-translate-y-1 transition-all"
                />
                <span
                  className="w-12 h-12 rounded-2xl flex items-center justify-center border group-hover:scale-110 group-hover:-rotate-6 transition-transform duration-300"
                  style={{ color: tpl.color, background: `${tpl.color}1c`, borderColor: `${tpl.color}40` }}
                >
                  <Icon size={26} weight="duotone" />
                </span>
                <span className="block font-display text-[15px] font-bold mt-4">{tpl.title}</span>
                <span className="block text-[11px] text-slate-400 mt-0.5">{tpl.desc}</span>
              </SpotlightCard>
            </motion.div>
          );
        })}
      </div>

      <motion.div variants={rise}>
        <LogoRibbon />
      </motion.div>

      {showRecoveryTip && (
        <motion.div variants={rise} className="tactile-panel rounded-2xl p-4 flex items-center gap-4 !border-brass-500/30">
          <QrCode size={32} weight="duotone" className="text-brass-400 shrink-0" />
          <p className="text-xs text-slate-300 flex-1">
            <strong className="text-brass-300 block text-[13px]">Copias de emergencia</strong>
            Crea tarjetas QR de emergencia por si algún día olvidas tu contraseña maestra.
          </p>
          <button
            type="button"
            onClick={onOpenSecurity}
            className="btn-titanium px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0"
          >
            Ver escudo <ArrowRight size={13} weight="bold" />
          </button>
        </motion.div>
      )}
    </motion.div>
  </SmoothScroll>
);
