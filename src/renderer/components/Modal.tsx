import React, { useEffect } from 'react';
import { motion } from 'motion/react';

/** Fondo difuminado + tarjeta que entra con rebote. Cierra con Escape. */
export const Modal: React.FC<{
  children: React.ReactNode;
  onClose: () => void;
  className?: string;
}> = ({ children, onClose, className = 'max-w-md' }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-vault-950/75 backdrop-blur-md flex items-center justify-center p-4 pt-10"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        initial={{ opacity: 0, scale: 0.9, y: 40, rotateX: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ type: 'spring', stiffness: 300, damping: 28 }}
        style={{ transformPerspective: 1100 }}
        className={`w-full ${className}`}
      >
        {children}
      </motion.div>
    </motion.div>
  );
};
