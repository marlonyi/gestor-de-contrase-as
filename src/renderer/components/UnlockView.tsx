import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowsClockwise,
  Check,
  Eye,
  EyeSlash,
  FileLock,
  FolderOpen,
  ImageSquare,
  LockKey,
  UploadSimple,
  Usb,
  Warning,
} from '@phosphor-icons/react';
import { AegisEmblem } from './BrandMark';
import type { VaultHeaderSummary } from '../../../electron/ipcHandlers';
import type { UnlockedResponse } from '../../../electron/preload';
import type { RemovableDriveInfo } from '../../core/types';
import { TactileInput, TactileSwitch } from './TactileUI';
import { VaultDoor3D } from './VaultDoor3D';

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

  if (score < 40) return { label: 'Débil', pct: 28, color: 'bg-rose-500' };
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

  return (
    <div className="h-full w-full vault-chassis flex overflow-hidden relative">
      {/* FULL-SCREEN FIXED 3D WEBGL STAGE (zero layout resize = locked 60fps!) */}
      <VaultDoor3D
        passwordLength={activePwdLength}
        usbConnected={keyfileReady}
        isUnlocking={loading}
        isOpening={isOpening}
      />

      {/* Smooth dark crossfade right as the camera enters the 3D tunnel */}
      <div
        className={`fixed inset-0 z-30 bg-vault-950 pointer-events-none transition-opacity duration-500 ${
          isOpening ? 'opacity-100 delay-[1350ms]' : 'opacity-0'
        }`}
      />

      {/* LEFT OVERLAY: Minimal Brand Header & Hardware Readout */}
      <div
        className={`w-[46%] min-w-[390px] flex flex-col justify-between p-9 relative z-10 pointer-events-none transition-opacity duration-500 ${
          isOpening ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AegisEmblem className="w-7 h-7" />
            <span className="font-display text-base font-bold tracking-[0.22em] text-ivory-100">
              AEGISVAULT
            </span>
          </div>
          <span className="etched-label text-brass-400/90">LOCAL · SIN RED</span>
        </div>

        <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-mono text-slate-400">
          <div className="flex items-center gap-2">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                loading
                  ? 'bg-cobalt-400 animate-pulse'
                  : activePwdLength >= 8
                    ? 'bg-brass-400'
                    : 'bg-slate-600'
              }`}
            />
            <span>
              {loading
                ? 'VERIFICANDO CLAVE'
                : activePwdLength >= 8
                  ? 'COMBINACIÓN ACTIVA'
                  : 'BLOQUEADA'}
            </span>
          </div>
          <span className="text-slate-500">
            {keyfileReady ? 'USB VINCULADA' : 'ARGON2ID · AES-256'}
          </span>
        </div>
      </div>

      {/* RIGHT PANEL: TACTILE CONTROLS */}
      <div
        className={`flex-1 relative z-10 flex flex-col justify-center px-12 py-8 overflow-y-auto border-l border-white/[0.06] bg-vault-950/75 backdrop-blur-md transition-all duration-500 ease-out ${
          isOpening ? 'opacity-0 translate-x-12 pointer-events-none' : 'opacity-100 translate-x-0'
        }`}
      >
        <div className="w-full max-w-[460px] mx-auto space-y-6">
          {lockReason && lockReason !== 'manual' && (
            <div className="tactile-panel px-4 py-2.5 rounded-lg text-xs text-brass-300 flex items-center gap-2">
              <LockKey size={16} weight="duotone" className="shrink-0" />
              {lockReason === 'timeout'
                ? 'Cerrada automáticamente por inactividad.'
                : 'Cerrada al bloquear o suspender el equipo.'}
            </div>
          )}

          {/* Architectural Tab Bar */}
          <div className="flex items-center gap-7 border-b border-white/[0.07]">
            {(
              [
                { id: 'unlock', label: 'Abrir' },
                { id: 'create', label: 'Crear Caja Fuerte' },
                { id: 'recover', label: 'Recuperar' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setError(null);
                }}
                className={`pb-3 font-display text-sm font-semibold transition border-b-2 -mb-px ${
                  tab === t.id
                    ? 'border-brass-400 text-ivory-100'
                    : 'border-transparent text-slate-500 hover:text-ivory-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/35 text-rose-200 text-xs flex items-start gap-2.5">
              <Warning size={16} weight="duotone" className="shrink-0 mt-0.5 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: UNLOCK */}
          {tab === 'unlock' && (
            <form onSubmit={handleUnlock} className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-ivory-100">
                  Desbloquear bóveda
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  Gira la combinación con tu contraseña maestra.
                </p>
              </div>

              <div className="tactile-panel rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="etched-label">Archivo activo</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleOpenVault}
                      className="text-xs text-brass-400 hover:text-brass-300 font-medium flex items-center gap-1"
                    >
                      <FolderOpen size={15} weight="duotone" />
                      Elegir
                    </button>
                    <button
                      type="button"
                      onClick={handleExtractFromPng}
                      className="text-xs text-cobalt-400 hover:text-ivory-100 font-medium flex items-center gap-1"
                    >
                      <ImageSquare size={15} weight="duotone" />
                      Desde foto PNG
                    </button>
                  </div>
                </div>
                {vaultSummary ? (
                  <div>
                    <p className="text-sm font-semibold text-ivory-100">{vaultSummary.vaultName}</p>
                    <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                      {vaultSummary.filePath}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">
                    Sin archivo seleccionado. Si es tu primera vez, ve a{' '}
                    <button
                      type="button"
                      onClick={() => setTab('create')}
                      className="text-brass-400 underline"
                    >
                      Crear Caja Fuerte
                    </button>
                    .
                  </p>
                )}
              </div>

              <TactileInput
                label="Contraseña maestra"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Escribe tu clave maestra"
                autoFocus
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="text-slate-400 hover:text-ivory-100 p-0.5"
                  >
                    {showPassword ? <EyeSlash size={17} weight="duotone" /> : <Eye size={17} weight="duotone" />}
                  </button>
                }
              />

              {vaultSummary?.requiresKeyfile && (
                <div className="tactile-panel rounded-xl p-4 space-y-3 border-brass-500/30">
                  <div className="flex items-center justify-between">
                    <span className="etched-label text-brass-300 flex items-center gap-1.5">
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
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !vaultSummary}
                className="btn-brass w-full py-3.5 rounded-lg font-display font-bold text-sm flex items-center justify-center gap-2"
              >
                {loading ? 'Abriendo mecanismo...' : 'Abrir Caja Fuerte'}
                {!loading && <ArrowRight size={16} weight="bold" />}
              </button>
            </form>
          )}

          {/* TAB 2: CREATE */}
          {tab === 'create' && (
            <form onSubmit={handleCreateVault} className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-ivory-100">
                  Nueva caja fuerte
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  Elige una contraseña maestra única. Dentro podrás guardar tus cuentas en 1 clic.
                </p>
              </div>

              <TactileInput
                label="Nombre"
                type="text"
                value={newVaultName}
                onChange={(e) => setNewVaultName(e.target.value)}
              />

              <div className="grid grid-cols-2 gap-3">
                <TactileInput
                  label="Contraseña maestra"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mín. 8 caracteres"
                />
                <TactileInput
                  label="Confirmar"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repite la clave"
                />
              </div>

              <div className="flex items-center gap-3">
                <div className="flex-1 h-1 rounded-full bg-vault-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${strength.color}`}
                    style={{ width: `${strength.pct}%` }}
                  />
                </div>
                <span className="etched-label">{strength.label}</span>
              </div>

              <div className="tactile-panel rounded-xl p-4 space-y-3">
                <TactileSwitch
                  checked={useKeyfile}
                  onChange={setUseKeyfile}
                  title="Exigir llave física en USB"
                  description="Opcional — puedes activarlo ahora o después."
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
              </div>

              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className="truncate mr-3 font-mono">{newVaultPath || 'Documentos'}</span>
                <button
                  type="button"
                  onClick={async () => {
                    const chosen = await window.vaultApi.saveNewVaultDialog(newVaultName);
                    if (chosen) setNewVaultPath(chosen);
                  }}
                  className="text-brass-400 hover:underline shrink-0 font-sans"
                >
                  Cambiar ruta
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-brass w-full py-3.5 rounded-lg font-display font-bold text-sm flex items-center justify-center gap-2"
              >
                {loading ? 'Forjando caja fuerte...' : 'Crear y Entrar'}
                {!loading && <ArrowRight size={16} weight="bold" />}
              </button>
            </form>
          )}

          {/* TAB 3: RECOVER */}
          {tab === 'recover' && (
            <form onSubmit={handleRecover} className="space-y-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-ivory-100">
                  Recuperar acceso
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  Carga tus copias de emergencia (.share o QR) para definir una contraseña nueva.
                </p>
              </div>

              <div className="tactile-panel rounded-xl p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ivory-100 truncate">
                    {vaultSummary ? vaultSummary.vaultName : 'Sin archivo seleccionado'}
                  </p>
                  {vaultSummary?.recovery?.enabled && (
                    <p className="text-[11px] text-brass-300">
                      Requiere {vaultSummary.recovery.threshold} de {vaultSummary.recovery.totalShares} copias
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
              </div>

              <div className="space-y-2">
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
                      onClick={() => setShareInputs((prev) => [...prev, ''])}
                      className="btn-titanium px-2.5 py-1 rounded-md text-xs"
                    >
                      +
                    </button>
                  </div>
                </div>
                {shareInputs.map((val, idx) => (
                  <div key={idx} className="tactile-slot rounded-lg px-3 py-2">
                    <input
                      type="text"
                      value={val}
                      onChange={(e) => {
                        const next = [...shareInputs];
                        next[idx] = e.target.value;
                        setShareInputs(next);
                      }}
                      placeholder={`Copia #${idx + 1} (AEGIS-SHARE-V1:...)`}
                      className="w-full bg-transparent text-xs font-mono text-ivory-100 placeholder-slate-600 focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/[0.06]">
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
              </div>

              <div className="flex items-end gap-2">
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
                  className="btn-titanium px-3 py-2.5 rounded-lg text-xs shrink-0"
                >
                  {recoverKeyfilePath ? 'USB lista' : 'Crear llave USB'}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-brass w-full py-3.5 rounded-lg font-display font-bold text-sm"
              >
                {loading ? 'Reconstruyendo clave...' : 'Recuperar y Restablecer'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
