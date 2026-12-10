/**
 * Efectos visuales compartidos: rosetas guilloché, scroll suave,
 * contadores animados y tarjetas con foco de luz.
 */
import React, { useEffect, useId, useMemo, useRef } from 'react';
import Lenis from 'lenis';
import {
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';

export const EASE_OUT = [0.16, 1, 0.3, 1] as const;

/** Variantes para que los hijos entren en cascada. */
export const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.055, delayChildren: 0.05 } },
};

export const rise = {
  hidden: { opacity: 0, y: 18, filter: 'blur(6px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.55, ease: EASE_OUT } },
};

function rosettePath(R: number, r: number, d: number, turns: number): string {
  const steps = turns * 90;
  let path = '';
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2 * turns;
    const k = ((R - r) / r) * t;
    const x = (R - r) * Math.cos(t) + d * Math.cos(k);
    const y = (R - r) * Math.sin(t) - d * Math.sin(k);
    path += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return path;
}

/**
 * Roseta guilloché: el trazo fino de billetes y pasaportes, generado matemáticamente.
 */
export const Guilloche: React.FC<{ color?: string; className?: string; opacity?: number }> = ({
  color = '#F2C46D',
  className = '',
  opacity = 0.35,
}) => {
  const id = useId();
  const paths = useMemo(
    () => [rosettePath(96, 7, 30, 7), rosettePath(75, 4, 18, 4), rosettePath(45, 5, 24, 5)],
    []
  );
  return (
    <svg
      viewBox="-130 -130 260 260"
      className={`pointer-events-none select-none ${className}`}
      style={{ opacity }}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={id} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="125">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor={color} />
          <stop offset="100%" stopColor={color} stopOpacity="0.15" />
        </radialGradient>
      </defs>
      <g fill="none" stroke={`url(#${id})`} strokeWidth="0.45">
        <path d={paths[0]} className="spin-slow" />
        <path d={paths[1]} className="spin-reverse" />
        <path d={paths[2]} className="spin-slow" />
      </g>
    </svg>
  );
};

/**
 * Área de scroll con inercia (Lenis), barra de progreso luminosa y bordes difuminados.
 */
export const SmoothScroll: React.FC<{
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  accent?: string;
}> = ({ children, className = '', contentClassName = '', accent = '#F2C46D' }) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollY } = useScroll({ container: wrapperRef });
  // 0 cuando no hay nada que desplazar, para que la barra no aparezca llena
  const ratio = useTransform(scrollY, (y) => {
    const el = wrapperRef.current;
    const max = el ? el.scrollHeight - el.clientHeight : 0;
    return max > 4 ? Math.min(1, y / max) : 0;
  });
  const progress = useSpring(ratio, { stiffness: 160, damping: 30 });

  useEffect(() => {
    if (reduced || !wrapperRef.current || !contentRef.current) return;
    const lenis = new Lenis({
      wrapper: wrapperRef.current,
      content: contentRef.current,
      autoRaf: true,
      lerp: 0.11,
    });
    return () => lenis.destroy();
  }, [reduced]);

  return (
    <div className={`scroll-root relative min-h-0 min-w-0 flex flex-col ${className}`}>
      <motion.div
        className="no-print absolute top-0 left-0 right-0 h-[2px] z-20 origin-left"
        style={{ scaleX: progress, background: `linear-gradient(90deg, transparent, ${accent})` }}
      />
      <div ref={wrapperRef} className="scroll-area scroll-fade flex-1 min-h-0 overflow-y-auto">
        <div ref={contentRef} className={contentClassName}>
          {children}
        </div>
      </div>
    </div>
  );
};

/** Número que cuenta hasta su valor. */
export const CountUp: React.FC<{ value: number; className?: string }> = ({ value, className }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reduced) {
      node.textContent = String(value);
      return;
    }
    const controls = animate(0, value, {
      duration: 1.1,
      ease: EASE_OUT,
      onUpdate: (v) => {
        node.textContent = String(Math.round(v));
      },
    });
    return () => controls.stop();
  }, [value, reduced]);

  return (
    <span ref={ref} className={className}>
      {value}
    </span>
  );
};

/** Tarjeta con inclinación 3D y un foco de luz que sigue el cursor. */
export const SpotlightCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  accent?: string;
  tilt?: number;
}> = ({ children, className = '', onClick, accent = '#F2C46D', tilt = 9 }) => {
  const reduced = useReducedMotion();
  const mx = useMotionValue(50);
  const my = useMotionValue(50);
  const rx = useSpring(0, { stiffness: 220, damping: 20 });
  const ry = useSpring(0, { stiffness: 220, damping: 20 });
  const light = useMotionTemplate`radial-gradient(340px circle at ${mx}% ${my}%, ${accent}30, transparent 62%)`;

  const handleMove = (e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    mx.set(px * 100);
    my.set(py * 100);
    if (!reduced) {
      rx.set((0.5 - py) * tilt);
      ry.set((px - 0.5) * tilt);
    }
  };

  const Component = onClick ? motion.button : motion.div;

  return (
    <Component
      {...(onClick ? { type: 'button' as const, onClick, whileTap: { scale: 0.97 } } : {})}
      onPointerMove={handleMove}
      onPointerLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      className={`group relative overflow-hidden ${className}`}
    >
      <motion.span
        className="no-print pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background: light }}
      />
      {children}
    </Component>
  );
};
