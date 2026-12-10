import React, { useId } from 'react';
import {
  Bank,
  CreditCard,
  IdentificationCard,
  Key,
  NotePencil,
} from '@phosphor-icons/react';
import {
  siAirbnb,
  siAnthropic,
  siApple,
  siBinance,
  siCloudflare,
  siDiscord,
  siDocker,
  siDropbox,
  siEpicgames,
  siFacebook,
  siFigma,
  siGithub,
  siGitlab,
  siGmail,
  siGoogle,
  siInstagram,
  siMastercard,
  siMercadopago,
  siNetflix,
  siNotion,
  siNubank,
  siPaypal,
  siPlaystation,
  siProton,
  siReddit,
  siSnapchat,
  siSpotify,
  siSteam,
  siStripe,
  siTelegram,
  siTiktok,
  siTwitch,
  siTrello,
  siUber,
  siVercel,
  siVisa,
  siWhatsapp,
  siWise,
  siX,
  siYoutube,
  siZoom,
  type SimpleIcon,
} from 'simple-icons';
import type { EntryCategory } from '../../core/types';

/**
 * Emblema de AegisVault: escudo hexagonal con dial de combinación y lámina holográfica.
 */
export const AegisEmblem: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => {
  const id = useId();
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE3A8" />
          <stop offset="45%" stopColor="#F2C46D" />
          <stop offset="75%" stopColor="#4FE0B5" />
          <stop offset="100%" stopColor="#A394FF" />
        </linearGradient>
      </defs>
      <path
        d="M24 3 42 12.5V27c0 8.5-7.4 14.6-18 18C13.400 41.600 6 35.500 6 27V12.500L24 3Z"
        fill="#111423"
        stroke={`url(#${id})`}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <circle
        cx="24"
        cy="23"
        r="10.500"
        stroke={`url(#${id})`}
        strokeWidth="1.6"
        strokeDasharray="2.2 3.3"
        className="spin-slow"
        style={{ transformOrigin: '24px 23px', animationDuration: '14s' }}
      />
      <circle cx="24" cy="21" r="4.200" fill={`url(#${id})`} />
      <path d="M22.200 23.500h3.600l1.500 7.500h-6.600l1.500-7.500Z" fill={`url(#${id})`} />
    </svg>
  );
};

interface BrandMatcher {
  keywords: string[];
  icon: SimpleIcon;
  lightAccent?: string; // Override very dark brand colors for dark UI legibility
}

const BRAND_CATALOG: BrandMatcher[] = [
  { keywords: ['gmail', 'mail.google'], icon: siGmail },
  { keywords: ['google'], icon: siGoogle },
  { keywords: ['github'], icon: siGithub, lightAccent: '#E2DDD3' },
  { keywords: ['gitlab'], icon: siGitlab },
  { keywords: ['netflix'], icon: siNetflix },
  { keywords: ['instagram'], icon: siInstagram },
  { keywords: ['spotify'], icon: siSpotify },
  { keywords: ['discord'], icon: siDiscord },
  { keywords: ['paypal'], icon: siPaypal, lightAccent: '#5B9BFF' },
  { keywords: ['mercadopago', 'mercado pago', 'mercado libre'], icon: siMercadopago },
  { keywords: ['steam'], icon: siSteam, lightAccent: '#8AB4F8' },
  { keywords: ['apple', 'icloud'], icon: siApple, lightAccent: '#E2DDD3' },
  { keywords: ['twitter', 'x.com'], icon: siX, lightAccent: '#E2DDD3' },
  { keywords: ['whatsapp'], icon: siWhatsapp },
  { keywords: ['youtube'], icon: siYoutube },
  { keywords: ['binance'], icon: siBinance },
  { keywords: ['notion'], icon: siNotion, lightAccent: '#E2DDD3' },
  { keywords: ['figma'], icon: siFigma },
  { keywords: ['twitch'], icon: siTwitch },
  { keywords: ['reddit'], icon: siReddit },
  { keywords: ['facebook', 'meta'], icon: siFacebook },
  { keywords: ['tiktok'], icon: siTiktok, lightAccent: '#F4F1EA' },
  { keywords: ['telegram'], icon: siTelegram },
  { keywords: ['proton'], icon: siProton },
  { keywords: ['stripe'], icon: siStripe },
  { keywords: ['visa'], icon: siVisa, lightAccent: '#6B9BFF' },
  { keywords: ['mastercard'], icon: siMastercard },
  { keywords: ['dropbox'], icon: siDropbox },
  { keywords: ['epic', 'epicgames'], icon: siEpicgames, lightAccent: '#E2DDD3' },
  { keywords: ['playstation', 'psn'], icon: siPlaystation, lightAccent: '#6B9BFF' },
  { keywords: ['uber'], icon: siUber, lightAccent: '#E2DDD3' },
  { keywords: ['airbnb'], icon: siAirbnb },
  { keywords: ['claude', 'anthropic'], icon: siAnthropic, lightAccent: '#E3DFD4' },
  { keywords: ['cloudflare'], icon: siCloudflare },
  { keywords: ['docker'], icon: siDocker },
  { keywords: ['nubank'], icon: siNubank, lightAccent: '#B66DFF' },
  { keywords: ['snapchat'], icon: siSnapchat },
  { keywords: ['trello'], icon: siTrello, lightAccent: '#5B9BFF' },
  { keywords: ['vercel'], icon: siVercel, lightAccent: '#E3DFD4' },
  { keywords: ['wise'], icon: siWise },
  { keywords: ['zoom'], icon: siZoom },
];

/** Color de marca de una entrada, usado para teñir su vista de detalle. */
export function brandAccent(title: string, url?: string): string | null {
  const matched = matchBrandIcon(title, url);
  return matched ? matched.lightAccent ?? `#${matched.icon.hex}` : null;
}

export function matchBrandIcon(title: string, url?: string): BrandMatcher | null {
  const haystack = `${title} ${url ?? ''}`.toLowerCase();
  for (const item of BRAND_CATALOG) {
    if (item.keywords.some((kw) => haystack.includes(kw))) {
      return item;
    }
  }
  return null;
}

interface ServiceBrandAvatarProps {
  title: string;
  url?: string;
  category: EntryCategory;
  size?: 'sm' | 'lg';
}

export const ServiceBrandAvatar: React.FC<ServiceBrandAvatarProps> = ({
  title,
  url,
  category,
  size = 'sm',
}) => {
  const matched = matchBrandIcon(title, url);
  const boxClass = size === 'lg' ? 'w-14 h-14 rounded-2xl' : 'w-10 h-10 rounded-xl';
  const iconSize = size === 'lg' ? 26 : 19;

  if (matched) {
    const color = matched.lightAccent ?? `#${matched.icon.hex}`;
    return (
      <div
        className={`${boxClass} flex items-center justify-center shrink-0 border`}
        style={{
          backgroundColor: `${color}18`,
          borderColor: `${color}40`,
        }}
        title={matched.icon.title}
      >
        <svg
          viewBox="0 0 24 24"
          width={iconSize}
          height={iconSize}
          fill={color}
          aria-hidden="true"
        >
          <path d={matched.icon.path} />
        </svg>
      </div>
    );
  }

  // Refined Phosphor Duotone fallback for custom/local entries
  const isBank = /banco|bank|bbva|santander|bancolombia|nequi|daviplata|nu\b/i.test(title);

  return (
    <div
      className={`${boxClass} bg-gradient-to-br from-brass-500/20 to-cobalt-500/10 border border-brass-500/30 flex items-center justify-center shrink-0 text-brass-300`}
    >
      {isBank ? (
        <Bank size={iconSize} weight="duotone" />
      ) : category === 'card' ? (
        <CreditCard size={iconSize} weight="duotone" className="text-cobalt-400" />
      ) : category === 'note' ? (
        <NotePencil size={iconSize} weight="duotone" className="text-amber-300" />
      ) : category === 'identity' ? (
        <IdentificationCard size={iconSize} weight="duotone" className="text-indigo-300" />
      ) : (
        <Key size={iconSize} weight="duotone" />
      )}
    </div>
  );
};
