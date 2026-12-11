import React, { useEffect, useState } from 'react';
import {
  ArrowsClockwise,
  CreditCard,
  DiceFive,
  IdentificationCard,
  Key,
  NotePencil,
  User,
  X,
} from '@phosphor-icons/react';
import { motion } from 'motion/react';
import { ServiceBrandAvatar } from './BrandMark';
import { LogoPicker } from './LogoPicker';
import { CardTypePicker } from './CardType';
import { CardColorPicker } from './CardColorPicker';
import { Guilloche } from './fx';
import { Modal } from './Modal';
import type { EntryCategory, VaultEntry } from '../../core/types';
import {
  TactileChipToggle,
  TactileInput,
  TactileSlider,
  TactileSwitch,
  TactileTextarea,
} from './TactileUI';

export interface EntryPreset {
  category: EntryCategory;
  title?: string;
  url?: string;
  tags?: string[];
}

interface EntryModalProps {
  initialEntry?: VaultEntry | null;
  preset?: EntryPreset | null;
  onClose: () => void;
  onSave: (
    entry: Omit<VaultEntry, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
}

const CATEGORIES: Array<{ id: EntryCategory; label: string; icon: React.ReactNode }> = [
  { id: 'login', label: 'Cuenta / Web', icon: <Key size={18} weight="duotone" /> },
  { id: 'card', label: 'Tarjeta', icon: <CreditCard size={18} weight="duotone" /> },
  { id: 'note', label: 'Nota Privada', icon: <NotePencil size={18} weight="duotone" /> },
  { id: 'identity', label: 'Documento', icon: <IdentificationCard size={18} weight="duotone" /> },
];

export const EntryModal: React.FC<EntryModalProps> = ({
  initialEntry,
  preset,
  onClose,
  onSave,
}) => {
  const [category, setCategory] = useState<EntryCategory>(
    initialEntry?.category ?? preset?.category ?? 'login'
  );
  const [title, setTitle] = useState(initialEntry?.title ?? preset?.title ?? '');
  const [username, setUsername] = useState(initialEntry?.username ?? '');
  const [password, setPassword] = useState(initialEntry?.password ?? '');
  const [totpSecret, setTotpSecret] = useState(initialEntry?.totpSecret ?? '');
  const [url, setUrl] = useState(initialEntry?.url ?? preset?.url ?? '');
  const [logo, setLogo] = useState(initialEntry?.logo);
  const [notes, setNotes] = useState(initialEntry?.notes ?? '');
  const [cardType, setCardType] = useState(initialEntry?.cardType);
  const [cardColor, setCardColor] = useState(initialEntry?.cardColor);
  const [cardHolder, setCardHolder] = useState(initialEntry?.cardHolder ?? '');
  const [cardNumber, setCardNumber] = useState(initialEntry?.cardNumber ?? '');
  const [cardExpiry, setCardExpiry] = useState(initialEntry?.cardExpiry ?? '');
  const [cardCvv, setCardCvv] = useState(initialEntry?.cardCvv ?? '');
  const [fullName, setFullName] = useState(initialEntry?.fullName ?? '');
  const [email, setEmail] = useState(initialEntry?.email ?? '');
  const [phone, setPhone] = useState(initialEntry?.phone ?? '');
  const [documentId, setDocumentId] = useState(initialEntry?.documentId ?? '');
  const [tagsText, setTagsText] = useState(
    initialEntry?.tags.join(', ') ?? preset?.tags?.join(', ') ?? ''
  );
  const [favorite, setFavorite] = useState(initialEntry?.favorite ?? false);

  const [showGen, setShowGen] = useState(false);
  const [genLength, setGenLength] = useState(20);
  const [genUpper, setGenUpper] = useState(true);
  const [genLower, setGenLower] = useState(true);
  const [genNums, setGenNums] = useState(true);
  const [genSymbols, setGenSymbols] = useState(true);
  const [entropyBits, setEntropyBits] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const handleGeneratePassword = async () => {
    const res = await window.vaultApi.generatePassword({
      length: genLength,
      uppercase: genUpper,
      lowercase: genLower,
      numbers: genNums,
      symbols: genSymbols,
    });
    setPassword(res.password);
    setEntropyBits(res.entropyBits);
  };

  const handleGeneratePassphrase = async () => {
    const res = await window.vaultApi.generatePassphrase(5);
    setPassword(res.password);
    setEntropyBits(res.entropyBits);
  };

  useEffect(() => {
    if (!initialEntry && category === 'login' && !password) {
      handleGeneratePassword();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const tags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      await onSave({
        id: initialEntry?.id,
        category,
        title: title.trim(),
        username: username.trim() || undefined,
        password: password || undefined,
        totpSecret: totpSecret.trim() || undefined,
        url: url.trim() || undefined,
        logo,
        notes: notes.trim() || undefined,
        cardType: category === 'card' ? cardType : undefined,
        cardColor: category === 'card' ? cardColor : undefined,
        cardHolder: cardHolder.trim() || undefined,
        cardNumber: cardNumber.trim() || undefined,
        cardExpiry: cardExpiry.trim() || undefined,
        cardCvv: cardCvv.trim() || undefined,
        fullName: fullName.trim() || undefined,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        documentId: documentId.trim() || undefined,
        tags,
        favorite,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal onClose={onClose} className="max-w-xl">
      <div className="w-full tactile-panel !bg-vault-900/95 rounded-3xl overflow-hidden flex flex-col max-h-[86vh]">
        <div className="relative overflow-hidden px-6 py-5 border-b border-white/[0.06] flex items-center justify-between">
          <Guilloche className="absolute right-4 -top-20 w-52 h-52" opacity={0.35} />
          <div className="relative">
            <h2 className="font-display text-xl font-bold text-ivory-100">
              {initialEntry ? 'Editar elemento guardado' : 'Guardar nuevo elemento'}
            </h2>
            <p className="text-[11px] text-slate-400">
              Se cifra al instante dentro de tu archivo local.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="relative btn-titanium p-2 rounded-xl text-slate-400 hover:text-ivory-100"
          >
            <X size={16} weight="bold" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-4 gap-1 tactile-slot rounded-2xl p-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                aria-pressed={category === cat.id}
                onClick={() => setCategory(cat.id)}
                className={`relative py-2.5 px-2 rounded-xl text-xs font-semibold flex flex-col items-center gap-1.5 transition-colors ${
                  category === cat.id ? 'text-vault-950' : 'text-slate-400 hover:text-ivory-100'
                }`}
              >
                {category === cat.id && (
                  <motion.span
                    layoutId="entry-category"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-br from-brass-300 to-brass-500"
                  />
                )}
                <span className="relative">{cat.icon}</span>
                <span className="relative">{cat.label}</span>
              </button>
            ))}
          </div>

          <TactileInput
            label="¿De qué sitio o servicio es? *"
            icon={<ServiceBrandAvatar title={title} url={url} category={category} logo={logo} />}
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. Gmail, GitHub, Netflix, Bancolombia..."
          />

          <LogoPicker logo={logo} onChange={setLogo} />

          {category === 'login' && (
            <>
              <TactileInput
                label="Correo o nombre de usuario"
                icon={<User size={19} weight="duotone" />}
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="tucorreo@ejemplo.com"
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="etched-label pl-0.5">Contraseña</span>
                  <div className="flex items-center gap-3">
                    {entropyBits !== null && (
                      <span
                        className={`text-[11px] font-mono ${
                          entropyBits >= 80
                            ? 'text-brass-300'
                            : entropyBits >= 60
                              ? 'text-cobalt-400'
                              : 'text-coral-400'
                        }`}
                      >
                        {entropyBits} bits
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowGen((v) => !v)}
                      className="text-xs text-brass-400 hover:text-brass-300 flex items-center gap-1"
                    >
                      <DiceFive size={15} weight="duotone" />
                      Ajustar generador
                    </button>
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="flex-1 tactile-slot rounded-lg px-3.5 py-2.5">
                    <input
                      type="text"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setEntropyBits(null);
                      }}
                      placeholder="Escribe la tuya o genera una nueva"
                      className="w-full bg-transparent text-sm font-mono text-ivory-100 placeholder-slate-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    title="Generar contraseña segura"
                    className="btn-titanium px-3.5 rounded-lg text-brass-400"
                  >
                    <ArrowsClockwise size={17} weight="duotone" />
                  </button>
                </div>

                {showGen && (
                  <div className="mt-2.5 p-4 rounded-xl tactile-slot space-y-3.5">
                    <TactileSlider
                      label="Longitud"
                      valueLabel={`${genLength} caracteres`}
                      min={10}
                      max={48}
                      value={genLength}
                      onChange={setGenLength}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        <TactileChipToggle
                          active={genUpper}
                          label="A-Z"
                          onClick={() => setGenUpper((v) => !v)}
                        />
                        <TactileChipToggle
                          active={genLower}
                          label="a-z"
                          onClick={() => setGenLower((v) => !v)}
                        />
                        <TactileChipToggle
                          active={genNums}
                          label="0-9"
                          onClick={() => setGenNums((v) => !v)}
                        />
                        <TactileChipToggle
                          active={genSymbols}
                          label="!@#$"
                          onClick={() => setGenSymbols((v) => !v)}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleGeneratePassphrase}
                        className="text-xs text-brass-400 hover:underline font-medium"
                      >
                        Frase fácil de leer
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <TactileInput
                  label="Sitio web (opcional)"
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                />
                <TactileInput
                  label="Clave 2FA / TOTP (opcional)"
                  mono
                  type="text"
                  value={totpSecret}
                  onChange={(e) => setTotpSecret(e.target.value)}
                  placeholder="JBSWY3DP... o otpauth://"
                />
              </div>
            </>
          )}

          {category === 'card' && (
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1.5">
                <span className="etched-label pl-0.5">Tipo de tarjeta</span>
                <CardTypePicker value={cardType} onChange={setCardType} />
              </div>
              <div className="col-span-2 space-y-2 pb-1">
                <span className="etched-label pl-0.5">Color de tu tarjeta</span>
                <CardColorPicker title={title} url={url} value={cardColor} onChange={setCardColor} />
              </div>
              <TactileInput
                className="col-span-2"
                label="Titular"
                type="text"
                value={cardHolder}
                onChange={(e) => setCardHolder(e.target.value)}
              />
              <TactileInput
                className="col-span-2"
                label="Número de tarjeta"
                mono
                type="text"
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
              />
              <TactileInput
                label="Vencimiento (MM/AA)"
                mono
                type="text"
                value={cardExpiry}
                onChange={(e) => setCardExpiry(e.target.value)}
                placeholder="12/29"
              />
              <TactileInput
                label="CVV / PIN"
                mono
                type="text"
                value={cardCvv}
                onChange={(e) => setCardCvv(e.target.value)}
              />
            </div>
          )}

          {category === 'identity' && (
            <div className="grid grid-cols-2 gap-3">
              <TactileInput
                className="col-span-2"
                label="Nombre completo"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <TactileInput
                label="Correo"
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <TactileInput
                label="Teléfono"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <TactileInput
                className="col-span-2"
                label="Número de documento / pasaporte"
                mono
                type="text"
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
              />
            </div>
          )}

          <TactileTextarea
            label="Notas privadas (opcional)"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Preguntas de seguridad, códigos de respaldo..."
          />

          <div className="pt-2 flex items-center justify-between gap-4">
            <div className="flex-1 tactile-slot rounded-lg px-3 py-2">
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Etiquetas (ej. trabajo, banco)"
                className="w-full bg-transparent text-xs text-ivory-100 placeholder-slate-500 focus:outline-none"
              />
            </div>
            <div className="w-36">
              <TactileSwitch checked={favorite} onChange={setFavorite} title="Favorita" />
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.06] flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="btn-titanium px-4 py-2.5 rounded-lg text-xs font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-brass px-6 py-2.5 rounded-lg font-display text-sm font-bold"
            >
              {saving ? 'Cifrando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
};
