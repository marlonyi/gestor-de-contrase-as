import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowsClockwise,
  Check,
  CheckCircle,
  CircleNotch,
  Eye,
  EyeSlash,
  FileLock,
  FolderOpen,
  ImageSquare,
  Lifebuoy,
  LockKey,
  LockKeyOpen,
  Password,
  Plus,
  PlusCircle,
  ShieldCheck,
  UploadSimple,
  Usb,
  Vault,
  Warning,
} from '@phosphor-icons/react';
import { AegisEmblem } from './BrandMark';
import type { VaultHeaderSummary } from '../../../electron/ipcHandlers';
import type { UnlockedResponse } from '../../../electron/preload';
import type { RemovableDriveInfo } from '../../core/types';
import { TactileInput, TactileSwitch } from './TactileUI';
import { VaultDoor3D } from './VaultDoor3D';
import { EASE_OUT, SmoothScroll, rise, stagger } from './fx';

interface UnlockViewProps {
  initialVault: VaultHeaderSummary | null;
  lockReason: 'manual' | 'timeout' | 'system' | null;
  onUnlocked: (res: UnlockedResponse) => void;
}

type AuthTab = 'unlock' | 'create' | 'recover';

function evaluatePasswordStrength(pwd: string): { label: string; pct: number; color: string } {
  if (!pwd) return { label: 'Mínimo 8 caracteres', pct: 0, color: 'bg-vault-700' };
  let score = 0;
  if (pwd.length >= 8) score += 25;
  if (pwd.length >= 14) score += 25;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 20;
  if (/[0-9]/.test(pwd)) score += 15;
  if (/[^a-zA-Z0-9]/.test(pwd)) score += 15;

  if (score < 40) return { label: 'Débil', pct: 28, color: 'bg-coral-400' };
  if (score < 70) return { label: 'Aceptable', pct: 58, color: 'bg-amber-400' };
  if (score < 90) return { label: 'Fuerte', pct: 82, color: 'bg-cobalt-400' };
  return { label: 'Blindada', pct: 100, color: 'bg-brass-400' };
}

export const UnlockView: React.FC<UnlockViewProps> = ({
  initialVault,
  lockReason,
  onUnlocked,
}) => {
  const [tab, setTab] = useState<AuthTab>(initialVault ? 'unlock' : 'create');
  const [vaultSummary, setVaultSummary] = useState<VaultHeaderSummary | null>(initialVault);
  const [usbDrives, setUsbDrives] = useState<RemovableDriveInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keyfilePath, setKeyfilePath] = useState<string | null>(null);

  const [newVaultName, setNewVaultName] = useState('Mi Caja Fuerte');
  const [newVaultPath, setNewVaultPath] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [useKeyfile, setUseKeyfile] = useState(false);
  const [createKeyfilePath, setCreateKeyfilePath] = useState<string | null>(null);
  const [keyfileHint, setKeyfileHint] = useState('');

  const [shareInputs, setShareInputs] = useState<string[]>(['', '']);
  const [recoverPassword, setRecoverPassword] = useState('');
  const [recoverConfirm, setRecoverConfirm] = useState('');
  const [recoverKeyfilePath, setRecoverKeyfilePath] = useState<string | null>(null);
  const [recoverKeyfileHint, setRecoverKeyfileHint] = useState('');

  const refreshUsbDrives = async () => {
    try {
      setUsbDrives(await window.vaultApi.listUsbDrives());
    } catch {
      setUsbDrives([]);
    }
  };

  useEffect(() => {
    refreshUsbDrives();
    window.vaultApi.getDefaultVaultPath('Mi Caja Fuerte').then((p) => {
      setNewVaultPath((prev) => prev ?? p);
    });
  }, []);

  useEffect(() => {
    if (initialVault) {
      setVaultSummary(initialVault);
      setTab('unlock');
    }
  }, [initialVault]);

  const activePwdLength =
    tab === 'unlock'
      ? password.length
      : tab === 'create'
        ? newPassword.length
        : recoverPassword.length;
  const keyfileReady =
    tab === 'unlock'
      ? Boolean(keyfilePath)
      : tab === 'create'
        ? useKeyfile && Boolean(createKeyfilePath)
        : Boolean(recoverKeyfilePath);

  const strength = evaluatePasswordStrength(newPassword);

  const handleOpenVault = async () => {
    setError(null);
    try {
      const summary = await window.vaultApi.openVaultDialog();
      if (summary) {
        setVaultSummary(summary);
        setKeyfilePath(null);
        if (summary.recovery?.enabled && summary.recovery.threshold > 2) {
          setShareInputs(Array.from({ length: summary.recovery.threshold }, () => ''));
        }
      }
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleExtractFromPng = async () => {
    setError(null);
    try {
      const extracted = await window.vaultApi.importVaultFromPng();
      if (extracted) {
        setVaultSummary(extracted);
        setKeyfilePath(null);
        setTab('unlock');
      }
    } catch (err) {
      setError((err as Error).message.replace(/^Error invoking remote method '[^']+':\s*Error:\s*/i, ''));
    }
  };

  const triggerVaultOpeningTransition = (res: UnlockedResponse) => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      onUnlocked(res);
      return;
    }
    setIsOpening(true);
    setTimeout(() => {
      onUnlocked(res);
    }, 1720);
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultSummary) {
      setError('Selecciona primero tu archivo de caja fuerte (.aegis).');
      return;
    }
    if (!password) {
      setError('Escribe tu contraseña maestra.');
      return;
    }
    if (vaultSummary.requiresKeyfile && !keyfilePath) {
      setError('Esta caja fuerte requiere su llave física en USB.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await window.vaultApi.unlockVault({
        filePath: vaultSummary.filePath,
        masterPassword: password,
        keyfilePath: vaultSummary.requiresKeyfile ? keyfilePath : null,
      });
      setPassword('');
      triggerVaultOpeningTransition(res);
    } catch (err) {
      setError((err as Error).message.replace(/^Error invoking remote method '[^']+':\s*Error:\s*/i, ''));
      setLoading(false);
    }
  };

  const handleCreateVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError('La contraseña maestra debe tener al menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    if (useKeyfile && !createKeyfilePath) {
      setError('Crea o elige el archivo llave en tu USB, o desactiva esa opción.');
      return;
    }

    const targetPath = newVaultPath ?? (await window.vaultApi.getDefaultVaultPath(newVaultName));
    setLoading(true);
    try {
      const res = await window.vaultApi.createVault({
        filePath: targetPath,
        vaultName: newVaultName,
        masterPassword: newPassword,
        keyfilePath: useKeyfile ? createKeyfilePath : null,
        keyfileHint: useKeyfile ? keyfileHint : undefined,
      });
      setNewPassword('');
      setConfirmPassword('');
      triggerVaultOpeningTransition(res);
    } catch (err) {
      setError((err as Error).message.replace(/^Error invoking remote method '[^']+':\s*Error:\s*/i, ''));
      setLoading(false);
    }
  };

  const handleImportShareFiles = async () => {
    setError(null);
    const loaded = await window.vaultApi.pickShareFilesDialog();
    if (loaded.length === 0) return;
    setShareInputs((prev) => {
      const nonEmpty = prev.filter((s) => s.trim().length > 0);
      const merged = Array.from(new Set([...nonEmpty, ...loaded]));
      const minSlots = Math.max(vaultSummary?.recovery?.threshold ?? 2, merged.length);
      while (merged.length < minSlots) merged.push('');
      return merged;
    });
  };

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!vaultSummary) {
      setError('Selecciona el archivo .aegis que quieres recuperar.');
      return;
    }
    const validShares = shareInputs.map((s) => s.trim()).filter(Boolean);
    if (validShares.length < 2) {
      setError('Agrega al menos 2 copias de recuperación.');
      return;
    }
    if (recoverPassword.length < 8) {
      setError('La nueva contraseña maestra debe tener al menos 8 caracteres.');
      return;
    }
    if (recoverPassword !== recoverConfirm) {
      setError('Las nuevas contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    try {
      const res = await window.vaultApi.recoverVaultWithShares({
        filePath: vaultSummary.filePath,
        shareStrings: validShares,
        newMasterPassword: recoverPassword,
        newKeyfilePath: recoverKeyfilePath,
        newKeyfileHint: recoverKeyfileHint,
      });
      setRecoverPassword('');
      setRecoverConfirm('');
      triggerVaultOpeningTransition(res);
    } catch (err) {
      setError((err as Error).message.replace(/^Error invoking remote method '[^']+':\s*Error:\s*/i, ''));
      setLoading(false);
    }
  };

  const tabs = [
    { id: 'unlock', label: 'Abrir', icon: <LockKeyOpen size={15} weight="duotone" /> },
    { id: 'create', label: 'Crear', icon: <PlusCircle size={15} weight="duotone" /> },
    { id: 'recover', label: 'Recuperar', icon: <Lifebuoy size={15} weight="duotone" /> },
  ] as const;

  const dialSegments = 16;
  const litSegments = Math.min(activePwdLength, dialSegments);
  const statusText = loading
    ? 'Verificando clave'
    : activePwdLength >= 8
      ? 'Combinación activa'
      : 'Bloqueada';

  const eyeButton = (
    <button
      type="button"
      onClick={() => setShowPassword((v) => !v)}
      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
      className="text-slate-400 hover:text-brass-300 p-1.5 transition-colors"
    >
      {showPassword ? <EyeSlash size={18} weight="duotone" /> : <Eye size={18} weight="duotone" />}
    </button>
  );

  const formMotion = {
    variants: stagger,
    initial: 'hidden',
    animate: 'show',
    exit: { opacity: 0, x: -24, transition: { duration: 0.16 } },
  };

  return (
    <div className="h-full w-full vault-chassis flex overflow-hidden relative">
      {/* Escena 3D a pantalla completa */}
      <VaultDoor3D
        passwordLength={activePwdLength}
        usbConnected={keyfileReady}
        isUnlocking={loading}
        isOpening={isOpening}
      />

      {/* Viñeta: oscurece los bordes de la pared y deja la puerta como foco */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_55%_75%_at_27%_46%,transparent_45%,rgba(7,8,15,0.55)_75%,rgba(7,8,15,0.92)_100%)]" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-44 bg-gradient-to-t from-vault-950 to-transparent" />
      <div className="pointer-events-none fixed left-0 top-9 w-96 h-40 bg-[radial-gradient(ellipse_at_top_left,rgba(7,8,15,0.96)_30%,transparent_70%)]" />

      <div
        className={`fixed inset-0 z-30 bg-vault-950 pointer-events-none transition-opacity duration-500 ${
          isOpening ? 'opacity-100 delay-[1350ms]' : 'opacity-0'
        }`}
      />

      {/* IZQUIERDA: marca y dial de combinación */}
      <motion.div
        variants={stagger}
        initial="hidden"
        animate="show"
        className={`flex-1 min-w-0 flex flex-col justify-between p-8 relative z-10 pointer-events-none transition-opacity duration-500 ${
          isOpening ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <motion.div variants={rise} className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AegisEmblem className="w-10 h-10" />
            <span className="font-display text-xl font-bold text-ivory-100">AegisVault</span>
          </div>
        </motion.div>

        <div className="space-y-4">
          <motion.div variants={rise} className="space-y-2 max-w-md">
            <div className="flex gap-1 h-4 items-center" aria-hidden="true">
              {Array.from({ length: dialSegments }, (_, i) => (
                <motion.span
                  key={i}
                  initial={false}
                  animate={{ scaleY: i < litSegments ? 1 : 0.4 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 26 }}
                  className={`h-full flex-1 rounded-sm transition-colors ${
                    i >= litSegments ? 'bg-vault-700' : litSegments >= 8 ? 'bg-brass-400' : 'bg-cobalt-400'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span className="flex items-center gap-2">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    loading
                      ? 'bg-cobalt-400 animate-ping'
                      : activePwdLength >= 8
                        ? 'bg-brass-400'
                        : 'bg-slate-600'
                  }`}
                />
                {statusText}
              </span>
              {keyfileReady && <span>Llave USB vinculada</span>}
            </div>
          </motion.div>
        </div>
      </motion.div>

      {/* DERECHA: formularios */}
      <div
        className={`w-[46%] min-w-[430px] max-w-[600px] relative z-10 p-4 flex transition-all duration-500 ease-out ${
          isOpening ? 'opacity-0 translate-x-16 pointer-events-none' : 'opacity-100 translate-x-0'
        }`}
      >
        <motion.div
          initial={{ opacity: 0, x: 60 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, ease: EASE_OUT }}
          className="tactile-panel rounded-3xl w-full flex overflow-hidden"
        >
          <SmoothScroll className="flex-1" contentClassName="px-8 py-6">
            <div className="w-full max-w-[440px] mx-auto space-y-5">
              {lockReason && lockReason !== 'manual' && (
                <div className="tactile-slot px-4 py-2.5 rounded-xl text-xs text-brass-300 flex items-center gap-2">
                  <LockKey size={16} weight="duotone" className="shrink-0" />
                  {lockReason === 'timeout'
                    ? 'Cerrada automáticamente por inactividad.'
                    : 'Cerrada al bloquear o suspender el equipo.'}
                </div>
              )}

              <div role="tablist" className="tactile-slot rounded-2xl p-1 flex">
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === t.id}
                    onClick={() => {
                      setTab(t.id);
                      setError(null);
                    }}
                    className={`relative flex-1 py-2.5 rounded-xl text-[13px] font-semibold transition-colors ${
                      tab === t.id ? 'text-vault-950' : 'text-slate-400 hover:text-ivory-100'
                    }`}
                  >
                    {tab === t.id && (
                      <motion.span
                        layoutId="auth-tab"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-brass-300 to-brass-500 shadow-[0_6px_20px_-6px_rgba(242,196,109,0.8)]"
                      />
                    )}
                    <span className="relative flex items-center justify-center gap-1.5">
                      {t.icon}
                      {t.label}
                    </span>
                  </button>
                ))}
              </div>

              <AnimatePresence>
                {error && (
                  <motion.div
                    role="alert"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto', x: [0, -8, 8, -4, 4, 0] }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="p-3.5 rounded-xl bg-coral-400/10 border border-coral-400/40 text-coral-300 text-xs flex items-start gap-2.5">
                      <Warning size={16} weight="duotone" className="shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence mode="wait">
                {/* ABRIR */}
                {tab === 'unlock' && (
                  <motion.form key="unlock" onSubmit={handleUnlock} {...formMotion} className="space-y-4">
                    <motion.div variants={rise}>
                      <h2 className="font-display text-3xl font-bold">Abrir caja fuerte</h2>
                    </motion.div>

                    <motion.div variants={rise} className="tactile-slot rounded-2xl p-4 space-y-3">
                      {vaultSummary ? (
                        <div className="flex items-center gap-3">
                          <span className="w-11 h-11 rounded-xl bg-brass-500/15 border border-brass-400/30 flex items-center justify-center text-brass-300 shrink-0">
                            <Vault size={22} weight="duotone" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{vaultSummary.vaultName}</p>
                            <p className="text-[11px] font-mono text-slate-400 truncate">
                              {vaultSummary.filePath}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400">
                          Aún no has elegido un archivo. Si es tu primera vez,{' '}
                          <button
                            type="button"
                            onClick={() => setTab('create')}
                            className="text-brass-400 underline"
                          >
                            crea tu caja fuerte
                          </button>
                          .
                        </p>
                      )}
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={handleOpenVault}
                          className="btn-titanium flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                          <FolderOpen size={15} weight="duotone" className="text-brass-400" />
                          Elegir archivo
                        </button>
                        <button
                          type="button"
                          onClick={handleExtractFromPng}
                          className="btn-titanium flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                          <ImageSquare size={15} weight="duotone" className="text-cobalt-400" />
                          Desde foto PNG
                        </button>
                      </div>
                    </motion.div>

                    <motion.div variants={rise}>
                      <TactileInput
                        label="Contraseña maestra"
                        icon={<Password size={19} weight="duotone" />}
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Escribe tu clave maestra"
                        autoFocus
                        rightSlot={eyeButton}
                      />
                    </motion.div>

                    {vaultSummary?.requiresKeyfile && (
                      <motion.div
                        variants={rise}
                        className="tactile-slot rounded-2xl p-4 space-y-3 !border-brass-500/35"
                      >
                        <div className="flex items-center justify-between">
                          <span className="etched-label !text-brass-300 flex items-center gap-1.5">
                            <Usb size={15} weight="duotone" />
                            Llave física USB requerida
                          </span>
                          <button
                            type="button"
                            onClick={refreshUsbDrives}
                            className="text-[11px] text-slate-400 hover:text-ivory-100 flex items-center gap-1"
                          >
                            <ArrowsClockwise size={13} weight="duotone" />
                            Detectar
                          </button>
                        </div>
                        {vaultSummary.keyfileHint && (
                          <p className="text-xs text-slate-400">
                            Pista: <strong className="text-ivory-100">{vaultSummary.keyfileHint}</strong>
                          </p>
                        )}
                        <div className="flex flex-wrap gap-2">
                          {usbDrives.map((drive) => (
                            <button
                              key={drive.letter}
                              type="button"
                              onClick={async () => {
                                const picked = await window.vaultApi.pickKeyfileDialog(drive.rootPath);
                                if (picked) setKeyfilePath(picked);
                              }}
                              className="btn-titanium px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5"
                            >
                              <Usb size={14} weight="duotone" className="text-brass-400" />
                              {drive.label} ({drive.letter})
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={async () => {
                              const picked = await window.vaultApi.pickKeyfileDialog(usbDrives[0]?.rootPath);
                              if (picked) setKeyfilePath(picked);
                            }}
                            className="btn-titanium px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5"
                          >
                            <FileLock size={14} weight="duotone" className="text-brass-400" />
                            {keyfilePath ? 'Cambiar archivo' : 'Elegir archivo llave'}
                          </button>
                        </div>
                        {keyfilePath && (
                          <p className="text-[11px] font-mono text-brass-300 truncate">{keyfilePath}</p>
                        )}
                      </motion.div>
                    )}

                    <motion.div variants={rise}>
                      <button
                        type="submit"
                        disabled={loading || !vaultSummary}
                        className="btn-brass w-full py-4 rounded-xl font-display font-bold text-base flex items-center justify-center gap-2"
                      >
                        {loading ? (
                          <>
                            <CircleNotch size={18} weight="bold" className="animate-spin" />
                            Abriendo...
                          </>
                        ) : (
                          <>
                            Abrir caja fuerte
                            <ArrowRight size={17} weight="bold" />
                          </>
                        )}
                      </button>
                    </motion.div>
                  </motion.form>
                )}

                {/* CREAR */}
                {tab === 'create' && (
                  <motion.form key="create" onSubmit={handleCreateVault} {...formMotion} className="space-y-3">
                    <motion.div variants={rise}>
                      <h2 className="font-display text-3xl font-bold">Nueva caja fuerte</h2>
                    </motion.div>

                    <motion.div variants={rise}>
                      <TactileInput
                        label="Nombre de la caja fuerte"
                        icon={<Vault size={19} weight="duotone" />}
                        type="text"
                        value={newVaultName}
                        onChange={(e) => setNewVaultName(e.target.value)}
                      />
                    </motion.div>

                    <motion.div variants={rise}>
                      <TactileInput
                        label="Contraseña maestra"
                        icon={<Password size={19} weight="duotone" />}
                        type={showPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Mínimo 8 caracteres"
                        rightSlot={eyeButton}
                      />
                    </motion.div>

                    <motion.div variants={rise}>
                      <TactileInput
                        label="Repite la contraseña"
                        icon={
                          confirmPassword && confirmPassword === newPassword ? (
                            <CheckCircle size={19} weight="fill" className="text-mint-400" />
                          ) : (
                            <ShieldCheck size={19} weight="duotone" />
                          )
                        }
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                    </motion.div>

                    <motion.div variants={rise} className="flex items-center gap-3">
                      <div className="flex-1 grid grid-cols-4 gap-1.5">
                        {[28, 58, 82, 100].map((step) => (
                          <div key={step} className="h-1.5 rounded-full bg-vault-700 overflow-hidden">
                            <motion.div
                              initial={false}
                              animate={{ scaleX: strength.pct >= step ? 1 : 0 }}
                              className={`h-full origin-left ${strength.color}`}
                            />
                          </div>
                        ))}
                      </div>
                      <span className="etched-label whitespace-nowrap">{strength.label}</span>
                    </motion.div>

                    <motion.div variants={rise} className="tactile-slot rounded-2xl p-4 space-y-3">
                      <TactileSwitch
                        checked={useKeyfile}
                        onChange={setUseKeyfile}
                        title="Exigir llave física en USB"
                        description="Opcional. Puedes activarlo ahora o después."
                      />

                      {useKeyfile && (
                        <div className="pt-3 border-t border-white/[0.06] space-y-2.5">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                const p = await window.vaultApi.createKeyfileDialog(usbDrives[0]?.rootPath);
                                if (p) setCreateKeyfilePath(p);
                              }}
                              className="btn-titanium px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 text-brass-300"
                            >
                              <FileLock size={14} weight="duotone" />
                              Crear llave {usbDrives[0] ? `en ${usbDrives[0].letter}` : ''}
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const p = await window.vaultApi.pickKeyfileDialog(usbDrives[0]?.rootPath);
                                if (p) setCreateKeyfilePath(p);
                              }}
                              className="btn-titanium px-3 py-1.5 rounded-lg text-xs"
                            >
                              Usar archivo existente
                            </button>
                          </div>
                          {createKeyfilePath && (
                            <p className="text-[11px] font-mono text-brass-300 truncate flex items-center gap-1">
                              <Check size={14} weight="bold" className="shrink-0" />
                              {createKeyfilePath}
                            </p>
                          )}
                          <TactileInput
                            label="Etiqueta de tu USB (opcional)"
                            type="text"
                            value={keyfileHint}
                            onChange={(e) => setKeyfileHint(e.target.value)}
                            placeholder="Ej. USB negra del llavero"
                          />
                        </div>
                      )}
                    </motion.div>

                    <motion.div
                      variants={rise}
                      className="flex items-center justify-between text-[11px] text-slate-500"
                    >
                      <span className="truncate mr-3 font-mono">{newVaultPath || 'Documentos'}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          const chosen = await window.vaultApi.saveNewVaultDialog(newVaultName);
                          if (chosen) setNewVaultPath(chosen);
                        }}
                        className="text-brass-400 hover:underline shrink-0"
                      >
                        Cambiar ruta
                      </button>
                    </motion.div>

                    <motion.div variants={rise}>
                      <button
                        type="submit"
                        disabled={loading}
                        className="btn-brass w-full py-4 rounded-xl font-display font-bold text-base flex items-center justify-center gap-2"
                      >
                        {loading ? 'Creando...' : 'Crear y entrar'}
                        {!loading && <ArrowRight size={17} weight="bold" />}
                      </button>
                    </motion.div>
                  </motion.form>
                )}

                {/* RECUPERAR */}
                {tab === 'recover' && (
                  <motion.form key="recover" onSubmit={handleRecover} {...formMotion} className="space-y-3.5">
                    <motion.div variants={rise}>
                      <h2 className="font-display text-3xl font-bold">Recuperar acceso</h2>
                      <p className="text-[13px] text-slate-400 mt-1">
                        Carga tus copias de emergencia (.share o QR) y escribe una contraseña nueva.
                      </p>
                    </motion.div>

                    <motion.div
                      variants={rise}
                      className="tactile-slot rounded-2xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">
                          {vaultSummary ? vaultSummary.vaultName : 'Sin archivo seleccionado'}
                        </p>
                        {vaultSummary?.recovery?.enabled && (
                          <p className="text-[11px] text-brass-300">
                            Requiere {vaultSummary.recovery.threshold} de{' '}
                            {vaultSummary.recovery.totalShares} copias
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={handleOpenVault}
                        className="btn-titanium px-3 py-1.5 rounded-lg text-xs shrink-0"
                      >
                        Elegir .aegis
                      </button>
                    </motion.div>

                    <motion.div variants={rise} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="etched-label">Copias de emergencia</span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={handleImportShareFiles}
                            className="btn-titanium px-2.5 py-1 rounded-md text-xs text-brass-300 flex items-center gap-1"
                          >
                            <UploadSimple size={13} weight="duotone" />
                            Cargar .share
                          </button>
                          <button
                            type="button"
                            aria-label="Agregar otra copia"
                            onClick={() => setShareInputs((prev) => [...prev, ''])}
                            className="btn-titanium px-2.5 py-1 rounded-md text-xs"
                          >
                            <Plus size={13} weight="bold" />
                          </button>
                        </div>
                      </div>
                      {shareInputs.map((val, idx) => (
                        <div key={idx} className="tactile-slot rounded-xl px-3 py-2.5 flex items-center gap-2.5">
                          <span
                            className={`w-5 h-5 rounded-full text-[10px] font-mono flex items-center justify-center shrink-0 border ${
                              val.trim()
                                ? 'bg-brass-400 text-vault-950 border-brass-300'
                                : 'border-white/15 text-slate-500'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <input
                            type="text"
                            aria-label={`Copia de emergencia ${idx + 1}`}
                            value={val}
                            onChange={(e) => {
                              const next = [...shareInputs];
                              next[idx] = e.target.value;
                              setShareInputs(next);
                            }}
                            placeholder="AEGIS-SHARE-V1:..."
                            className="w-full bg-transparent text-xs font-mono text-ivory-100 placeholder-slate-600 focus:outline-none"
                          />
                        </div>
                      ))}
                    </motion.div>

                    <motion.div variants={rise} className="grid grid-cols-2 gap-3">
                      <TactileInput
                        label="Nueva contraseña"
                        type="password"
                        value={recoverPassword}
                        onChange={(e) => setRecoverPassword(e.target.value)}
                      />
                      <TactileInput
                        label="Confirmar"
                        type="password"
                        value={recoverConfirm}
                        onChange={(e) => setRecoverConfirm(e.target.value)}
                      />
                    </motion.div>

                    <motion.div variants={rise} className="flex items-stretch gap-2">
                      <TactileInput
                        className="flex-1"
                        label="Nueva USB (opcional)"
                        type="text"
                        value={recoverKeyfileHint}
                        onChange={(e) => setRecoverKeyfileHint(e.target.value)}
                        placeholder="Etiqueta de tu USB"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const p = await window.vaultApi.createKeyfileDialog(usbDrives[0]?.rootPath);
                          if (p) setRecoverKeyfilePath(p);
                        }}
                        className="btn-titanium px-3 rounded-xl text-xs shrink-0 flex items-center gap-1.5"
                      >
                        <Usb size={14} weight="duotone" />
                        {recoverKeyfilePath ? 'USB lista' : 'Crear llave USB'}
                      </button>
                    </motion.div>

                    <motion.div variants={rise}>
                      <button
                        type="submit"
                        disabled={loading}
                        className="btn-brass w-full py-4 rounded-xl font-display font-bold text-base"
                      >
                        {loading ? 'Reconstruyendo clave...' : 'Recuperar y restablecer'}
                      </button>
                    </motion.div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </SmoothScroll>
        </motion.div>
      </div>
    </div>
  );
};
