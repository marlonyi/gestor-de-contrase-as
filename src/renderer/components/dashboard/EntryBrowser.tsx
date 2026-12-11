import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Copy,
  CreditCard,
  DeviceMobile,
  EnvelopeSimple,
  Eye,
  EyeSlash,
  GlobeHemisphereWest,
  Hash,
  IdentificationCard,
  MagnifyingGlass,
  NotePencil,
  Password,
  PencilSimple,
  Phone,
  Star,
  Trash,
  User,
} from '@phosphor-icons/react';
import { ServiceBrandAvatar, brandAccent } from '../BrandMark';
import { Card3D } from '../Card3D';
import { cardColor } from '../cardColor';
import { CARD_TYPE_LABEL, CardTypeTag, lastDigits } from '../CardType';
import { Guilloche, SmoothScroll, rise, stagger } from '../fx';
import type { TotpCodeResult } from '../../../core/totp';
import type { EntryCategory, VaultEntry } from '../../../core/types';

const CATEGORY_ACCENT: Record<EntryCategory, string> = {
  login: '#4FE0B5',
  card: '#A394FF',
  note: '#7DD3FC',
  identity: '#F9A8D4',
};

const CATEGORY_NAME: Record<EntryCategory, string> = {
  login: 'Cuenta',
  card: 'Tarjeta',
  note: 'Nota privada',
  identity: 'Documento',
};

interface EntryBrowserProps {
  sectionTitle: string;
  entries: VaultEntry[];
  selected: VaultEntry | null;
  onSelect: (id: string) => void;
  search: string;
  onSearch: (value: string) => void;
  blur: boolean;
  copiedField: string | null;
  onCopy: (label: string, value?: string) => void;
  onToggleFav: (id: string) => void;
  onEdit: (entry: VaultEntry) => void;
  onTrash: (entry: VaultEntry) => void;
}

export const EntryBrowser: React.FC<EntryBrowserProps> = ({
  sectionTitle,
  entries,
  selected,
  onSelect,
  search,
  onSearch,
  blur,
  copiedField,
  onCopy,
  onToggleFav,
  onEdit,
  onTrash,
}) => {
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex-1 flex min-w-0 min-h-0">
      {/* Lista */}
      <div className="w-72 shrink-0 border-r border-white/[0.06] bg-vault-950/50 flex flex-col min-h-0">
        <div className="p-3.5 space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-xl font-bold">{sectionTitle}</h2>
            <span className="text-[11px] font-mono text-slate-500">{entries.length}</span>
          </div>
          <div className="tactile-slot field-shell rounded-xl flex items-center px-3 py-2.5 gap-2">
            <MagnifyingGlass size={16} weight="duotone" className="text-slate-500 shrink-0" />
            <input
              ref={searchRef}
              type="text"
              aria-label="Buscar"
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Buscar..."
              className="w-full bg-transparent text-xs text-ivory-100 placeholder-slate-500 focus:outline-none"
            />
            <kbd className="text-[9px] font-mono text-slate-500 border border-white/10 rounded px-1 shrink-0">
              Ctrl K
            </kbd>
          </div>
        </div>

        <SmoothScroll className="flex-1" contentClassName="px-2 pb-6 pt-1">
          {entries.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-400">
              Nada por aquí. Prueba otra búsqueda o guarda un elemento nuevo.
            </p>
          ) : (
            <AnimatePresence initial>
              {entries.map((entry, i) => {
                const active = selected?.id === entry.id;
                const accent = brandAccent(entry.title, entry.url) ?? CATEGORY_ACCENT[entry.category];
                return (
                  <motion.button
                    layout="position"
                    key={entry.id}
                    type="button"
                    onClick={() => onSelect(entry.id)}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0, transition: { delay: Math.min(i, 10) * 0.04 } }}
                    exit={{ opacity: 0, x: -20 }}
                    whileHover={{ x: 3 }}
                    className="relative w-full p-2.5 mb-1 rounded-2xl text-left flex items-center gap-3"
                  >
                    {active && (
                      <motion.span
                        layoutId="entry-highlight"
                        transition={{ type: 'spring', stiffness: 440, damping: 38 }}
                        className="absolute inset-0 rounded-2xl border"
                        style={{
                          background: `linear-gradient(100deg, ${accent}2e, rgba(255,255,255,0.025) 70%)`,
                          borderColor: `${accent}55`,
                        }}
                      />
                    )}
                    <span className="relative">
                      <ServiceBrandAvatar title={entry.title} url={entry.url} category={entry.category} logo={entry.logo} />
                    </span>
                    <span className="relative min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold truncate">{entry.title}</span>
                        {entry.favorite && <Star size={12} weight="fill" className="text-brass-400 shrink-0" />}
                      </span>
                      <span className="flex items-center gap-2 text-xs text-slate-400">
                        {entry.category === 'card' && <CardTypeTag type={entry.cardType} color={cardColor(entry.title, entry.url, entry.cardColor)} />}
                        <span className="truncate">
                          {(entry.category === 'card' && lastDigits(entry.cardNumber)) ||
                            entry.username || entry.email || entry.cardHolder || CATEGORY_NAME[entry.category]}
                        </span>
                      </span>
                    </span>
                  </motion.button>
                );
              })}
            </AnimatePresence>
          )}
        </SmoothScroll>
      </div>

      {/* Detalle */}
      <AnimatePresence mode="wait">
        {selected ? (
          <EntryDetail
            key={selected.id}
            entry={selected}
            blur={blur}
            copiedField={copiedField}
            onCopy={onCopy}
            onToggleFav={onToggleFav}
            onEdit={onEdit}
            onTrash={onTrash}
          />
        ) : (
          <motion.div
            key="none"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 relative flex items-center justify-center text-slate-500 text-sm"
          >
            <Guilloche className="absolute w-[420px] h-[420px]" opacity={0.2} />
            <span className="relative">Elige un elemento de la lista.</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

type DetailProps = Pick<
  EntryBrowserProps,
  'blur' | 'copiedField' | 'onCopy' | 'onToggleFav' | 'onEdit' | 'onTrash'
> & { entry: VaultEntry };

const EntryDetail: React.FC<DetailProps> = ({
  entry,
  blur,
  copiedField,
  onCopy,
  onToggleFav,
  onEdit,
  onTrash,
}) => {
  const [revealed, setRevealed] = useState(false);
  const [shownKeys, setShownKeys] = useState<Record<string, boolean>>({});
  const accent = brandAccent(entry.title, entry.url) ?? CATEGORY_ACCENT[entry.category];

  const rows: Array<{
    key: string;
    label: string;
    value?: string;
    icon: React.ReactNode;
    mono?: boolean;
    sensitive?: boolean;
    /** Texto que se muestra mientras el dato está oculto. */
    masked?: string;
  }> = [
    { key: 'url', label: 'Sitio web', value: entry.url, icon: <GlobeHemisphereWest size={19} weight="duotone" /> },
    { key: 'cardHolder', label: 'Titular', value: entry.cardHolder, icon: <User size={19} weight="duotone" /> },
    { key: 'cardNumber', label: 'Número de tarjeta', value: entry.cardNumber, icon: <CreditCard size={19} weight="duotone" />, mono: true, sensitive: true, masked: `•••• •••• •••• ${entry.cardNumber?.replace(/\s+/g, '').slice(-4)}` },
    { key: 'cardExpiry', label: 'Vencimiento', value: entry.cardExpiry, icon: <Hash size={19} weight="duotone" />, mono: true },
    { key: 'cardCvv', label: 'CVV', value: entry.cardCvv, icon: <Password size={19} weight="duotone" />, mono: true, sensitive: true, masked: '•••' },
    { key: 'fullName', label: 'Nombre completo', value: entry.fullName, icon: <User size={19} weight="duotone" /> },
    { key: 'email', label: 'Correo', value: entry.email, icon: <EnvelopeSimple size={19} weight="duotone" /> },
    { key: 'phone', label: 'Teléfono', value: entry.phone, icon: <Phone size={19} weight="duotone" /> },
    { key: 'documentId', label: 'Documento', value: entry.documentId, icon: <IdentificationCard size={19} weight="duotone" />, mono: true, sensitive: true },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }}
      className="flex-1 flex min-w-0 min-h-0"
    >
      <SmoothScroll className="flex-1" contentClassName="pb-10" accent={accent}>
        {/* Cabecera teñida con el color de la marca */}
        <header
          className="relative overflow-hidden px-7 pt-8 pb-6 border-b border-white/[0.06]"
          style={{ background: `linear-gradient(150deg, ${accent}30, transparent 65%)` }}
        >
          <Guilloche color={accent} className="absolute -right-16 -top-24 w-[340px] h-[340px]" opacity={0.55} />
          <motion.div
            initial={{ scale: 0.5, rotateY: -90 }}
            animate={{ scale: 1, rotateY: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 17 }}
            className="relative inline-block rounded-2xl"
            style={{ boxShadow: `0 14px 40px -10px ${accent}` }}
          >
            <ServiceBrandAvatar title={entry.title} url={entry.url} category={entry.category} logo={entry.logo} size="lg" />
          </motion.div>
          <div className="relative mt-4 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-3xl font-extrabold break-words">{entry.title}</h2>
              <p className="text-xs text-slate-400 mt-1">
                {CATEGORY_NAME[entry.category]}
                {entry.category === 'card' && entry.cardType && ` de ${CARD_TYPE_LABEL[entry.cardType].toLowerCase()}`} · Guardado el {new Date(entry.updatedAt).toLocaleString()}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.8, rotate: 72 }}
                onClick={() => onToggleFav(entry.id)}
                className="btn-titanium p-2.5 rounded-xl"
                aria-label="Marcar como favorita"
                aria-pressed={entry.favorite}
                title="Favorita"
              >
                <Star
                  size={17}
                  weight={entry.favorite ? 'fill' : 'duotone'}
                  className={entry.favorite ? 'text-brass-400' : ''}
                />
              </motion.button>
              <button
                type="button"
                onClick={() => onEdit(entry)}
                className="btn-titanium px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5"
              >
                <PencilSimple size={15} weight="duotone" />
                Editar
              </button>
              <button
                type="button"
                onClick={() => onTrash(entry)}
                className="btn-titanium p-2.5 rounded-xl hover:!text-coral-400 hover:!border-coral-400/40"
                aria-label="Mover a la papelera"
                title="Mover a la Papelera"
              >
                <Trash size={17} weight="duotone" />
              </button>
            </div>
          </div>
        </header>

        <motion.div variants={stagger} initial="hidden" animate="show" className="px-7 pt-6 space-y-3 max-w-3xl">
          {entry.category === 'card' && (
            <motion.div variants={rise} className="pb-3">
              <Card3D
                title={entry.title}
                cardType={entry.cardType}
                color={cardColor(entry.title, entry.url, entry.cardColor)}
                cardHolder={entry.cardHolder}
                cardNumber={entry.cardNumber}
                cardExpiry={entry.cardExpiry}
                cardCvv={entry.cardCvv}
                blur={blur}
                onCopy={onCopy}
                copiedField={copiedField}
              />
            </motion.div>
          )}

          {entry.username && (
            <FieldRow
              label="Usuario / correo"
              value={entry.username}
              icon={<User size={19} weight="duotone" />}
              accent={accent}
              copied={copiedField === 'username'}
              onCopy={() => onCopy('username', entry.username)}
            />
          )}

          {entry.password && (
            <FieldRow
              label="Contraseña"
              value={revealed ? entry.password : '••••••••••••••••'}
              icon={<Password size={19} weight="duotone" />}
              accent={accent}
              mono
              blur={blur}
              primary
              copied={copiedField === 'password'}
              onCopy={() => onCopy('password', entry.password)}
              extra={
                <RevealButton shown={revealed} name="Contraseña" onClick={() => setRevealed((v) => !v)} />
              }
            />
          )}

          {entry.totpSecret && (
            <TotpRow
              secret={entry.totpSecret}
              blur={blur}
              copied={copiedField === 'totp'}
              onCopy={(code) => onCopy('totp', code)}
            />
          )}

          {rows.map(
            (row) =>
              row.value && (
                <FieldRow
                  key={row.key}
                  label={row.label}
                  value={row.masked && !shownKeys[row.key] ? row.masked : row.value}
                  icon={row.icon}
                  accent={accent}
                  mono={row.mono}
                  blur={row.sensitive && blur}
                  copied={copiedField === row.key}
                  onCopy={() => onCopy(row.key, row.value)}
                  extra={
                    row.masked && (
                      <RevealButton
                        shown={Boolean(shownKeys[row.key])}
                        name={row.label}
                        onClick={() => setShownKeys((prev) => ({ ...prev, [row.key]: !prev[row.key] }))}
                      />
                    )
                  }
                />
              )
          )}

          {entry.notes && (
            <motion.div variants={rise} className="tactile-panel rounded-2xl p-4">
              <span className="etched-label flex items-center gap-1.5 mb-2">
                <NotePencil size={15} weight="duotone" />
                Notas privadas
              </span>
              <p className={`text-sm text-ivory-200 whitespace-pre-wrap ${blur ? 'blur-sm select-none' : ''}`}>
                {entry.notes}
              </p>
            </motion.div>
          )}

          {entry.tags.length > 0 && (
            <motion.div variants={rise} className="flex flex-wrap gap-2 pt-1">
              {entry.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1 rounded-full text-xs border"
                  style={{ borderColor: `${accent}45`, background: `${accent}12` }}
                >
                  #{tag}
                </span>
              ))}
            </motion.div>
          )}
        </motion.div>
      </SmoothScroll>
    </motion.div>
  );
};

interface FieldRowProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  accent: string;
  mono?: boolean;
  blur?: boolean;
  primary?: boolean;
  copied: boolean;
  onCopy: () => void;
  extra?: React.ReactNode;
}

const FieldRow: React.FC<FieldRowProps> = ({
  label,
  value,
  icon,
  accent,
  mono,
  blur,
  primary,
  copied,
  onCopy,
  extra,
}) => (
  <motion.div variants={rise} whileHover={{ y: -2 }} className="tactile-panel rounded-2xl p-3.5 flex items-center gap-3.5">
    <span
      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
      style={{ background: `${accent}1c`, color: accent }}
    >
      {icon}
    </span>
    <div className="min-w-0 flex-1">
      <span className="etched-label block">{label}</span>
      <span
        className={`text-sm block mt-0.5 break-all transition ${mono ? 'font-mono' : ''} ${
          blur ? 'blur-md select-none' : ''
        }`}
      >
        {value}
      </span>
    </div>
    <div className="flex items-center gap-1.5 shrink-0">
      {extra}
      <CopyButton copied={copied} onClick={onCopy} primary={primary} />
    </div>
  </motion.div>
);

const RevealButton: React.FC<{ shown: boolean; name: string; onClick: () => void }> = ({
  shown,
  name,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className="btn-titanium p-2 rounded-lg"
    aria-label={`${shown ? 'Ocultar' : 'Mostrar'} ${name.toLowerCase()}`}
    title="Mostrar / Ocultar"
  >
    {shown ? <EyeSlash size={17} weight="duotone" /> : <Eye size={17} weight="duotone" />}
  </button>
);

const CopyButton: React.FC<{ copied: boolean; onClick: () => void; primary?: boolean }> = ({
  copied,
  onClick,
  primary,
}) => (
  <motion.button
    type="button"
    onClick={onClick}
    whileTap={{ scale: 0.9 }}
    className={`rounded-lg px-3 py-2 text-xs font-semibold flex items-center gap-1.5 ${
      copied ? 'bg-mint-400 text-vault-950' : primary ? 'btn-brass' : 'btn-titanium'
    }`}
  >
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={copied ? 'ok' : 'copy'}
        initial={{ scale: 0, rotate: -45 }}
        animate={{ scale: 1, rotate: 0 }}
        exit={{ scale: 0 }}
        transition={{ duration: 0.14 }}
        className="flex"
      >
        {copied ? <Check size={15} weight="bold" /> : <Copy size={15} weight="duotone" />}
      </motion.span>
    </AnimatePresence>
    {copied ? 'Copiado' : 'Copiar'}
  </motion.button>
);

const TotpRow: React.FC<{
  secret: string;
  blur: boolean;
  copied: boolean;
  onCopy: (code: string) => void;
}> = ({ secret, blur, copied, onCopy }) => {
  const [totp, setTotp] = useState<TotpCodeResult | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const tick = async () => {
      try {
        const res = await window.vaultApi.generateTotp(secret);
        if (active) {
          setTotp(res);
          setErr(null);
        }
      } catch (e) {
        if (active) setErr((e as Error).message);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [secret]);

  const code = totp?.code ?? '------';
  const half = Math.ceil(code.length / 2);
  const ratio = totp ? totp.remainingSeconds / totp.period : 0;
  const expiring = totp ? totp.remainingSeconds <= 5 : false;
  const color = expiring ? '#FF7084' : '#A394FF';

  return (
    <motion.div variants={rise} className="tactile-panel rounded-2xl p-3.5 flex items-center gap-3.5 !border-cobalt-400/35">
      {/* Anillo de cuenta regresiva */}
      <div className="relative w-10 h-10 shrink-0">
        <svg viewBox="0 0 40 40" className="w-10 h-10 -rotate-90" aria-hidden="true">
          <circle cx="20" cy="20" r="17" fill="none" stroke="#252B44" strokeWidth="3.5" />
          <motion.circle
            cx="20"
            cy="20"
            r="17"
            fill="none"
            stroke={color}
            strokeWidth="3.5"
            strokeLinecap="round"
            initial={false}
            animate={{ pathLength: ratio }}
            transition={{ duration: 0.9, ease: 'linear' }}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-[10px] font-mono" style={{ color }}>
          {totp?.remainingSeconds ?? 0}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <span className="etched-label !text-cobalt-400 flex items-center gap-1.5">
          <DeviceMobile size={14} weight="duotone" />
          Código 2FA
        </span>
        {err ? (
          <p className="text-xs text-coral-400 mt-1">{err}</p>
        ) : (
          <motion.span
            key={code}
            initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            className={`block text-2xl font-mono font-semibold tracking-[0.14em] ${
              expiring ? 'text-coral-400' : 'text-ivory-100'
            } ${blur ? '!blur-md select-none' : ''}`}
          >
            {code.slice(0, half)} {code.slice(half)}
          </motion.span>
        )}
      </div>
      {totp && <CopyButton copied={copied} onClick={() => onCopy(totp.code)} />}
    </motion.div>
  );
};
