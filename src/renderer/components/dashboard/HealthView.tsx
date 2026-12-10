import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle, CopySimple, DeviceMobile, LockOpen, Warning } from '@phosphor-icons/react';
import { HealthGyro3D } from '../Visual3D';
import { CountUp, EASE_OUT, Guilloche, SmoothScroll, SpotlightCard, rise, stagger } from '../fx';
import type { PasswordHealthReport } from '../../../core/types';

export const HealthView: React.FC<{
  report: PasswordHealthReport | null;
  onFix: (entryId: string) => void;
}> = ({ report, onFix }) => {
  if (!report) {
    return <div className="flex-1 flex items-center justify-center text-sm text-slate-400">Analizando...</div>;
  }

  const tone =
    report.score >= 85
      ? { color: '#4FE0B5', title: 'Tu bóveda está en forma' }
      : report.score >= 55
        ? { color: '#F2C46D', title: 'Hay claves que reforzar' }
        : { color: '#FF7084', title: 'Tu bóveda necesita atención' };

  const stats = [
    { label: 'Débiles', value: report.weakCount, hint: 'Menos de 60 bits de entropía', color: '#F2C46D', icon: <LockOpen size={22} weight="duotone" /> },
    { label: 'Repetidas', value: report.reusedCount, hint: 'Usadas en más de un sitio', color: '#FF7084', icon: <CopySimple size={22} weight="duotone" /> },
    { label: 'Sin 2FA', value: report.no2faCount, hint: 'Opcional, pero recomendado', color: '#A394FF', icon: <DeviceMobile size={22} weight="duotone" /> },
  ];

  return (
    <SmoothScroll className="flex-1" contentClassName="p-7 pb-12" accent={tone.color}>
      <motion.div variants={stagger} initial="hidden" animate="show" className="max-w-4xl mx-auto space-y-5">
        {/* Marcador principal */}
        <motion.section variants={rise} className="tactile-panel rounded-3xl overflow-hidden p-6 flex items-center gap-8 flex-wrap">
          <div className="relative w-56 h-56 shrink-0 mx-auto">
            <Guilloche color={tone.color} className="absolute -inset-6" opacity={0.3} />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-36">
                <HealthGyro3D score={report.score} />
              </div>
            </div>
            <svg viewBox="0 0 200 200" className="absolute inset-0 -rotate-90" aria-hidden="true">
              <circle cx="100" cy="100" r="92" fill="none" stroke="#252B44" strokeWidth="9" />
              <motion.circle
                cx="100"
                cy="100"
                r="92"
                fill="none"
                stroke={tone.color}
                strokeWidth="9"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: report.score / 100 }}
                transition={{ duration: 1.4, ease: EASE_OUT, delay: 0.2 }}
                style={{ filter: `drop-shadow(0 0 8px ${tone.color})` }}
              />
            </svg>
          </div>
          <div className="relative flex-1 min-w-[220px]">
            <div className="font-display font-extrabold text-7xl leading-none" style={{ color: tone.color }}>
              <CountUp value={report.score} />
              <span className="text-2xl text-slate-500">/100</span>
            </div>
            <h2 className="font-display text-2xl font-bold mt-3">{tone.title}</h2>
            <p className="text-[13px] text-slate-400 mt-1 max-w-sm">
              {report.totalPasswords} contraseñas analizadas en este equipo, sin enviar nada a ningún sitio.
            </p>
          </div>
        </motion.section>

        <div className="grid grid-cols-3 gap-4">
          {stats.map((s) => (
            <motion.div key={s.label} variants={rise}>
              <SpotlightCard accent={s.color} className="tactile-panel rounded-2xl p-5 h-full">
                <span style={{ color: s.color }}>{s.icon}</span>
                <CountUp value={s.value} className="block font-display text-4xl font-extrabold mt-3" />
                <span className="block text-sm font-semibold mt-1">{s.label}</span>
                <span className="block text-[11px] text-slate-400">{s.hint}</span>
              </SpotlightCard>
            </motion.div>
          ))}
        </div>

        {report.issues.length === 0 ? (
          <motion.div variants={rise} className="p-6 rounded-2xl bg-mint-400/10 border border-mint-400/35 text-mint-300 text-sm flex items-center gap-3">
            <CheckCircle size={24} weight="duotone" />
            Todo en orden: tus contraseñas guardadas son únicas y fuertes.
          </motion.div>
        ) : (
          <div className="space-y-2.5">
            {report.issues.map((issue, i) => {
              const color =
                issue.severity === 'high' ? '#FF7084' : issue.severity === 'medium' ? '#F2C46D' : '#A394FF';
              return (
                <motion.div
                  key={`${issue.entryId}-${i}`}
                  initial={{ opacity: 0, y: 28, scale: 0.96 }}
                  whileInView={{ opacity: 1, y: 0, scale: 1 }}
                  viewport={{ once: true, margin: '-20px' }}
                  className="p-4 rounded-2xl tactile-panel flex items-center gap-4 overflow-hidden"
                >
                  <span className="absolute left-0 inset-y-0 w-1" style={{ background: color }} />
                  <Warning size={20} weight="duotone" style={{ color }} className="shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold">{issue.entryTitle}</div>
                    <div className="text-xs text-slate-400">{issue.message}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onFix(issue.entryId)}
                    className="btn-titanium px-4 py-2 rounded-xl text-xs font-semibold shrink-0"
                  >
                    Mejorar
                  </button>
                </motion.div>
              );
            })}
          </div>
        )}
      </motion.div>
    </SmoothScroll>
  );
};
