/** Cinta en movimiento con los logos de los servicios que AegisVault reconoce. */
import React from 'react';
import { motion } from 'motion/react';
import {
  siApple,
  siBinance,
  siDiscord,
  siDropbox,
  siFacebook,
  siFigma,
  siGithub,
  siGmail,
  siInstagram,
  siNetflix,
  siPaypal,
  siPlaystation,
  siSpotify,
  siSteam,
  siTelegram,
  siTwitch,
  siWhatsapp,
  siYoutube,
  type SimpleIcon,
} from 'simple-icons';

// Las marcas con color muy oscuro usan un tono claro para verse sobre el fondo
const LIGHT: Record<string, string> = {
  Apple: '#E3DFD4',
  GitHub: '#E3DFD4',
  PayPal: '#5B9BFF',
  PlayStation: '#6B9BFF',
  Steam: '#8AB4F8',
};

// Cada marca aparece una sola vez. Son suficientes para que la franja (máx. 768 px)
// nunca muestre dos logos iguales a la vez.
const ICONS: SimpleIcon[] = [
  siGmail, siGithub, siNetflix, siInstagram, siSpotify, siPaypal, siSteam, siWhatsapp, siYoutube,
  siDiscord, siApple, siBinance, siFigma, siTwitch, siFacebook, siTelegram, siDropbox, siPlaystation,
];

export const LogoRibbon: React.FC = () => (
  <div
    aria-hidden="true"
    className="overflow-hidden py-1 [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]"
  >
    <motion.div
      className="flex w-max"
      animate={{ x: ['0%', '-50%'] }}
      transition={{ duration: 45, repeat: Infinity, ease: 'linear' }}
    >
      {/* La segunda copia entra por la derecha para que el bucle no tenga cortes */}
      {[...ICONS, ...ICONS].map((icon, i) => (
        <span
          key={i}
          className="mr-4 w-16 h-16 rounded-2xl border border-white/10 bg-vault-850/95 flex items-center justify-center shrink-0"
        >
          <svg viewBox="0 0 24 24" className="w-8 h-8" fill={LIGHT[icon.title] ?? `#${icon.hex}`}>
            <path d={icon.path} />
          </svg>
        </span>
      ))}
    </motion.div>
  </div>
);
