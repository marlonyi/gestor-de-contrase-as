/** Entrada de la app: el escudo gira en 3D, se abre paso y deja ver la bóveda. */
import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

const SHIELD = 'M24 3 42 12.5V27c0 8.5-7.4 14.6-18 18C13.4 41.6 6 35.5 6 27V12.5L24 3Z';
const KEYHOLE = 'M22.2 23.5h3.6l1.5 7.5h-6.6l1.5-7.5Z';
const DEPTH = 14; // capas apiladas que dan el grosor
const DURATION_MS = 2100;

/** Una lámina del escudo. Las de atrás son bronce oscuro y forman el canto. */
const Layer: React.FC<{ index: number }> = ({ index }) => {
  const front = index === 0;
  const shade = 52 - index * 2;
  return (
    <svg
      viewBox="0 0 48 48"
      className="absolute inset-0 h-full w-full"
      style={{ transform: `translateZ(${(DEPTH / 2 - index) * 1.6}px)` }}
      fill="none"
    >
      {front ? (
        <>
          <defs>
            <linearGradient id="intro-metal" x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFE3A8" />
              <stop offset="45%" stopColor="#F2C46D" />
              <stop offset="75%" stopColor="#4FE0B5" />
              <stop offset="100%" stopColor="#A394FF" />
            </linearGradient>
          </defs>
          <path d={SHIELD} fill="#111423" stroke="url(#intro-metal)" strokeWidth="2.4" strokeLinejoin="round" />
          <motion.circle
            cx="24"
            cy="23"
            r="10.5"
            stroke="url(#intro-metal)"
            strokeWidth="1.6"
            strokeDasharray="2.2 3.3"
            style={{ transformOrigin: '24px 23px' }}
            initial={{ rotate: -220 }}
            animate={{ rotate: 0 }}
            transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
          />
          <circle cx="24" cy="21" r="4.2" fill="url(#intro-metal)" />
          <path d={KEYHOLE} fill="url(#intro-metal)" />
        </>
      ) : (
        <path d={SHIELD} fill="#111423" stroke={`hsl(38 55% ${shade}%)`} strokeWidth="2.4" strokeLinejoin="round" />
      )}
    </svg>
  );
};

export const Intro: React.FC = () => {
  const [visible, setVisible] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), DURATION_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="intro"
          aria-hidden="true"
          onClick={() => setVisible(false)}
          exit={{ opacity: 0, transition: { duration: 0.55 } }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07080f]"
        >
          {/* La opacidad va en esta capa: si fuera en la del escudo, lo aplanaría */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            style={{ perspective: 700 }}
          >
            <motion.div
              className="relative h-40 w-40"
              style={{ transformStyle: 'preserve-3d' }}
              initial={{ rotateY: -200, rotateX: 18, scale: 0.4 }}
              animate={{ rotateY: 360, rotateX: 0, scale: 1 }}
              exit={{ scale: 3.2, transition: { duration: 0.55, ease: 'easeIn' } }}
              transition={{ duration: 1.8, ease: [0.45, 0.05, 0.25, 1] }}
            >
              {Array.from({ length: DEPTH }, (_, i) => (
                <Layer key={i} index={DEPTH - 1 - i} />
              ))}
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
