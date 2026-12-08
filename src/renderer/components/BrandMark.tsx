import React from 'react';
import {
  Bank,
  CreditCard,
  IdentificationCard,
  Key,
  NotePencil,
} from '@phosphor-icons/react';
import {
  siAirbnb,
  siApple,
  siBinance,
  siDiscord,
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
  siPaypal,
  siPlaystation,
  siProton,
  siReddit,
  siSpotify,
  siSteam,
  siStripe,
  siTelegram,
  siTiktok,
  siTwitch,
  siUber,
  siVisa,
  siWhatsapp,
  siX,
  siYoutube,
  type SimpleIcon,
} from 'simple-icons';
import type { EntryCategory } from '../../core/types';

/**
 * Custom geometric brushed-brass emblem for AegisVault.
 */
export const AegisEmblem: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="aegisBrassGrad" x1="4" y1="2" x2="32" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F3D99B" />
        <stop offset="55%" stopColor="#D4A853" />
        <stop offset="100%" stopColor="#9E7428" />
      </linearGradient>
    </defs>
    {/* Hexagonal armored vault crest */}
    <path
      d="M18 2.5L31.5 10.25V25.75L18 33.5L4.5 25.75V10.25L18 2.5Z"
      fill="#101622"
      stroke="url(#aegisBrassGrad)"
      strokeWidth="2"
    />
    {/* Inner precision vault ring */}
    <circle cx="18" cy="18" r="8.2" stroke="url(#aegisBrassGrad)" strokeWidth="1.4" strokeOpacity="0.6" />
    {/* 3-spoke geometric lock core */}
    <path
      d="M18 11.2V18M18 18L23.8 21.4M18 18L12.2 21.4"
      stroke="url(#aegisBrassGrad)"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <circle cx="18" cy="18" r="2.6" fill="url(#aegisBrassGrad)" />
  </svg>
);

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
  { keywords: ['instagram', 'ig'], icon: siInstagram },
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
];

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
      className={`${boxClass} bg-vault-850 border border-brass-500/25 flex items-center justify-center shrink-0 text-brass-300`}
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
