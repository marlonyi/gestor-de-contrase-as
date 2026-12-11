import React, { useEffect, useState } from 'react';
import {
  ArrowsClockwise,
  CheckCircle,
  CloudArrowUp,
  DownloadSimple,
  FileLock,
  GearSix,
  Ghost,
  ImageSquare,
  Key,
  Printer,
  QrCode,
  UploadSimple,
  Usb,
  Warning,
} from '@phosphor-icons/react';
import type { VaultHeaderSummary } from '../../../electron/ipcHandlers';
import type { GeneratedShareOutput, RemovableDriveInfo, VaultSettings } from '../../core/types';
import { motion } from 'motion/react';
import { TactileInput, TactileSlider, TactileSwitch } from './TactileUI';
import { EASE_OUT, Guilloche, SmoothScroll, SpotlightCard } from './fx';
import { PixelStego, TwinSlots } from './SecurityVisuals';
import { BackupPanel } from './BackupPanel';
import { ShamirCore3D, UsbKey3D } from './Visual3D';

interface SecurityCenterProps {
  summary: VaultHeaderSummary;
  settings: VaultSettings;
  onSummaryUpdated: (summary: VaultHeaderSummary) => void;
  onSettingsUpdated: (settings: VaultSettings) => void;
  initialTab?: SecTab;
}

export type SecTab = 'shamir' | 'backup' | 'usb' | 'duress' | 'stego' | 'preferences';

export const SecurityCenter: React.FC<SecurityCenterProps> = ({
  summary,
  settings,
  onSummaryUpdated,
  onSettingsUpdated,
  initialTab = 'shamir',
}) => {
  const [tab, setTab] = useState<SecTab>(initialTab);
  const [usbDrives, setUsbDrives] = useState<RemovableDriveInfo[]>([]);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [totalShares, setTotalShares] = useState(3);
  const [threshold, setThreshold] = useState(2);
  const [generatedShares, setGeneratedShares] = useState<GeneratedShareOutput[]>([]);
  const [busy, setBusy] = useState(false);
  const [dryRunInputs, setDryRunInputs] = useState<string[]>(['', '']);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [useKeyfile, setUseKeyfile] = useState(summary.requiresKeyfile);
  const [newKeyfilePath, setNewKeyfilePath] = useState<string | null>(null);
  const [newKeyfileHint, setNewKeyfileHint] = useState(summary.keyfileHint ?? '');

  const [autoLockMinutes, setAutoLockMinutes] = useState(settings.autoLockMinutes);
  const [clipboardSeconds, setClipboardSeconds] = useState(settings.clipboardClearSeconds);
  const [blurOnBlur, setBlurOnBlur] = useState(settings.blurSensitiveOnBlur);

  const [duressPassword, setDuressPassword] = useState('');
  const [duressConfirm, setDuressConfirm] = useState('');
  const [duressKeyfilePath, setDuressKeyfilePath] = useState<string | null>(null);
  const [duressSampleEntries, setDuressSampleEntries] = useState(true);

  const [carrierPngPath, setCarrierPngPath] = useState<string | null>(null);

  const refreshUsb = async () => {
    setUsbDrives(await window.vaultApi.listUsbDrives());
  };

  useEffect(() => {
    refreshUsb();
  }, []);

  const panelMotion = {
    initial: { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, ease: EASE_OUT },
  };

  const handleGenerateShamir = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await window.vaultApi.setupShamirShares({ totalShares, threshold });
      onSummaryUpdated(res.summary);
      setGeneratedShares(res.shares);
      setDryRunInputs(Array.from({ length: threshold }, () => ''));
      setStatusMsg({
        type: 'ok',
        text: `¡Listo! Se crearon ${res.shares.length} tarjetas QR de emergencia (necesitarás ${threshold} para recuperar el acceso).`,
      });
    } catch (err) {
      setStatusMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleDryRun = async () => {
    setStatusMsg(null);
    const valid = dryRunInputs.map((s) => s.trim()).filter(Boolean);
    try {
      const ok = await window.vaultApi.verifyShamirDryRun(valid);
      if (ok) {
        setStatusMsg({
          type: 'ok',
          text: 'Prueba exitosa: tus copias de emergencia abren tu caja fuerte correctamente.',
        });
      }
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: (err as Error).message.replace(/^Error invoking remote method '[^']+':\s*Error:\s*/i, ''),
      });
    }
  };

  const handleChangeCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (newPassword.length < 8) {
      setStatusMsg({ type: 'err', text: 'La nueva contraseña debe tener al menos 8 caracteres.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatusMsg({ type: 'err', text: 'Las contraseñas no coinciden.' });
      return;
    }
    if (useKeyfile && !newKeyfilePath) {
      setStatusMsg({
        type: 'err',
        text: 'Genera o selecciona el archivo llave en tu memoria USB.',
      });
      return;
    }

    setBusy(true);
    try {
      const updated = await window.vaultApi.changeMasterCredentials({
        newMasterPassword: newPassword,
        newKeyfilePath: useKeyfile ? newKeyfilePath : null,
        newKeyfileHint: useKeyfile ? newKeyfileHint : undefined,
      });
      onSummaryUpdated(updated);
      setNewPassword('');
      setConfirmPassword('');
      setStatusMsg({
        type: 'ok',
        text: 'Contraseña maestra y llave USB actualizadas correctamente.',
      });
    } catch (err) {
      setStatusMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const handleSetupDuress = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (duressPassword.length < 8) {
      setStatusMsg({ type: 'err', text: 'La contraseña señuelo debe tener al menos 8 caracteres.' });
      return;
    }
    if (duressPassword !== duressConfirm) {
      setStatusMsg({ type: 'err', text: 'Las contraseñas señuelo no coinciden.' });
      return;
    }
    if (summary.requiresKeyfile && !duressKeyfilePath) {
      setStatusMsg({
        type: 'err',
        text: 'Adjunta tu archivo llave USB actual para vincular la bóveda señuelo.',
      });
      return;
    }

    setBusy(true);
    try {
      const updated = await window.vaultApi.setupDuressVault({
        duressPassword,
        keyfilePath: summary.requiresKeyfile ? duressKeyfilePath : null,
        sampleEntries: duressSampleEntries,
      });
      onSummaryUpdated(updated);
      setDuressPassword('');
      setDuressConfirm('');
      setStatusMsg({
        type: 'ok',
        text: 'Caja fuerte señuelo lista. Si alguna vez inicias sesión con esa contraseña, verás solo las cuentas falsas sin ningún rastro de las reales.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: (err as Error).message.replace(/^Error invoking remote method '[^']+':\s*Error:\s*/i, ''),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleExportStego = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const savedPath = await window.vaultApi.exportVaultToPng({ carrierPngPath });
      if (savedPath) {
        setStatusMsg({
          type: 'ok',
          text: `Respaldo oculto guardado en: ${savedPath}. Puedes restaurarlo en cualquier PC con "Desde foto PNG".`,
        });
      }
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: (err as Error).message.replace(/^Error invoking remote method '[^']+':\s*Error:\s*/i, ''),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSavePrefs = async () => {
    const updated = await window.vaultApi.updateSettings({
      autoLockMinutes,
      clipboardClearSeconds: clipboardSeconds,
      blurSensitiveOnBlur: blurOnBlur,
    });
    onSettingsUpdated(updated);
    setStatusMsg({ type: 'ok', text: 'Preferencias guardadas.' });
  };

  const tabs = [
    { id: 'shamir', label: 'Tarjetas QR', icon: QrCode, color: '#F2C46D', blurb: 'Reparte tu llave en pedazos para no perderla nunca.' },
    { id: 'backup', label: 'Copia', icon: CloudArrowUp, color: '#93C5FD', blurb: 'Guarda una copia cifrada fuera de este PC.' },
    { id: 'usb', label: 'Llave USB', icon: Usb, color: '#4FE0B5', blurb: 'Convierte una memoria USB en la segunda llave.' },
    { id: 'duress', label: 'Señuelo', icon: Ghost, color: '#A394FF', blurb: 'Una segunda bóveda creíble para emergencias.' },
    { id: 'stego', label: 'Foto PNG', icon: ImageSquare, color: '#7DD3FC', blurb: 'Esconde tu respaldo a la vista de todos.' },
    { id: 'preferences', label: 'Preferencias', icon: GearSix, color: '#F9A8D4', blurb: 'Decide cuándo se bloquea y qué se limpia.' },
  ] as const;
  const current = tabs.find((t) => t.id === tab)!;

  return (
    <SmoothScroll className="flex-1" contentClassName="p-7 pb-12" accent={current.color}>
      <div className="max-w-4xl mx-auto space-y-5">
        <header className="no-print tactile-panel rounded-3xl overflow-hidden p-6">
          <Guilloche color={current.color} className="absolute -right-12 -top-24 w-80 h-80" opacity={0.45} />
          <h2 className="relative font-display text-3xl font-extrabold">Escudo y respaldos</h2>
          <motion.p
            key={tab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative text-[13px] text-slate-300 mt-1"
          >
            {current.blurb}
          </motion.p>

          <div role="tablist" className="relative mt-5 tactile-slot rounded-2xl p-1 flex gap-1">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTab(item.id);
                    setStatusMsg(null);
                  }}
                  className={`relative flex-1 py-2.5 px-1 rounded-xl text-xs font-semibold transition-colors ${
                    active ? 'text-vault-950' : 'text-slate-400 hover:text-ivory-100'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="security-tab"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-xl"
                      style={{ background: item.color, boxShadow: `0 8px 24px -8px ${item.color}` }}
                    />
                  )}
                  <span className="relative flex items-center justify-center gap-1.5 whitespace-nowrap">
                    <Icon size={16} weight={active ? 'fill' : 'duotone'} />
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </header>

      {statusMsg && (
        <div
          className={`no-print p-4 rounded-xl border text-xs flex items-start gap-2.5 ${
            statusMsg.type === 'ok'
              ? 'bg-brass-500/10 border-brass-500/35 text-brass-300'
              : 'bg-coral-400/10 border-coral-400/40 text-coral-300'
          }`}
        >
          {statusMsg.type === 'ok' ? (
            <CheckCircle size={17} weight="duotone" className="shrink-0 mt-0.5" />
          ) : (
            <Warning size={17} weight="duotone" className="shrink-0 mt-0.5" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* TAB: SHAMIR QR */}
      {tab === 'shamir' && (
        <motion.div {...panelMotion} className="space-y-5">
          <div className="no-print p-6 rounded-3xl tactile-panel space-y-5 max-w-4xl">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
              <div className="md:col-span-2 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-ivory-100">
                      Tarjetas QR de emergencia (Shamir)
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Divide tu clave en <strong>{totalShares} fragmentos</strong>; necesitas{' '}
                      <strong className="text-brass-300">{threshold} dorados</strong> para
                      reconstruir el acceso. Una sola tarjeta no revela nada.
                    </p>
                  </div>
                  {summary.recovery?.enabled && (
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-brass-500/15 text-brass-300 border border-brass-500/30 shrink-0">
                      Activo: {summary.recovery.threshold} de {summary.recovery.totalShares}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-6 pt-1">
                  <TactileSlider
                    label="Tarjetas totales (N)"
                    valueLabel={`${totalShares} tarjetas`}
                    min={2}
                    max={7}
                    value={totalShares}
                    onChange={(n) => {
                      setTotalShares(n);
                      if (threshold > n) setThreshold(n);
                    }}
                  />
                  <TactileSlider
                    label="Mínimo para recuperar (K)"
                    valueLabel={`${threshold} tarjetas`}
                    min={2}
                    max={totalShares}
                    value={threshold}
                    onChange={setThreshold}
                  />
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGenerateShamir}
                  className="btn-brass px-5 py-2.5 rounded-lg font-display text-sm font-bold flex items-center gap-2"
                >
                  <QrCode size={17} weight="duotone" />
                  {summary.recovery?.enabled
                    ? `Generar ${totalShares} tarjetas nuevas (${threshold} de ${totalShares})`
                    : `Crear ${totalShares} tarjetas de emergencia (${threshold} de ${totalShares})`}
                </button>
              </div>

              <div className="tactile-slot rounded-xl p-2 flex flex-col items-center">
                <ShamirCore3D totalShares={totalShares} threshold={threshold} />
                <span className="etched-label text-[9px] pb-1">
                  {threshold} DE {totalShares} FRAGMENTOS ACTIVOS
                </span>
              </div>
            </div>
          </div>

          {generatedShares.length > 0 && (
            <div className="space-y-4">
              <div className="no-print flex items-center justify-between max-w-4xl">
                <h3 className="font-display text-base font-bold text-ivory-100">
                  Guarda cada tarjeta en un lugar distinto
                </h3>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-titanium px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                >
                  <Printer size={16} weight="duotone" />
                  Imprimir tarjetas QR
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-4xl">
                {generatedShares.map((share) => (
                  <SpotlightCard
                    key={share.index}
                    className="print-card p-4 rounded-3xl tactile-panel flex flex-col items-center text-center space-y-3"
                  >
                    <div className="w-full flex items-center justify-between text-xs">
                      <span className="font-bold text-brass-300">
                        Tarjeta #{share.index} de {share.totalShares}
                      </span>
                      <span className="text-slate-400">Necesitas {share.threshold}</span>
                    </div>

                    {share.qrDataUrl && (
                      <div className="p-2 bg-white rounded-xl">
                        <img
                          src={share.qrDataUrl}
                          alt={`QR Tarjeta ${share.index}`}
                          className="w-40 h-40"
                        />
                      </div>
                    )}

                    <p className="w-full text-left text-[10px] font-mono text-slate-400 break-all bg-vault-950 p-2 rounded-lg border border-vault-800 max-h-16 overflow-y-auto">
                      {share.shareString}
                    </p>

                    <button
                      type="button"
                      onClick={() =>
                        window.vaultApi.saveShareFileDialog(
                          share.index,
                          share.vaultName,
                          share.shareString
                        )
                      }
                      className="no-print btn-titanium w-full py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5"
                    >
                      <DownloadSimple size={15} weight="duotone" />
                      Guardar archivo .share
                    </button>
                  </SpotlightCard>
                ))}
              </div>
            </div>
          )}

          {summary.recovery?.enabled && (
            <div className="no-print p-6 rounded-3xl tactile-panel space-y-3 max-w-3xl">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-ivory-100">Probar mis copias ahora</h3>
                  <p className="text-xs text-slate-400">
                    Verifica que tus archivos <code>.share</code> funcionan antes de guardarlos.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const loaded = await window.vaultApi.pickShareFilesDialog();
                    if (loaded.length > 0) setDryRunInputs(loaded);
                  }}
                  className="btn-titanium px-3 py-1.5 rounded-lg text-xs text-brass-300 flex items-center gap-1.5"
                >
                  <UploadSimple size={15} weight="duotone" />
                  Cargar .share
                </button>
              </div>
              <div className="space-y-2">
                {dryRunInputs.map((val, idx) => (
                  <div key={idx} className="tactile-slot rounded-lg px-3 py-2">
                    <input
                      type="text"
                      value={val}
                      onChange={(e) => {
                        const next = [...dryRunInputs];
                        next[idx] = e.target.value;
                        setDryRunInputs(next);
                      }}
                      placeholder={`Pega copia #${idx + 1}`}
                      className="w-full bg-transparent text-xs font-mono text-ivory-100 placeholder-slate-500 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleDryRun}
                className="btn-titanium px-4 py-2 rounded-lg text-xs font-semibold text-brass-300"
              >
                Comprobar recuperación
              </button>
            </div>
          )}
        </motion.div>
      )}

      {tab === 'backup' && (
        <motion.div {...panelMotion} className="no-print">
          <BackupPanel requiresKeyfile={summary.requiresKeyfile} />
        </motion.div>
      )}

      {/* TAB: USB KEYFILE & MASTER PASSWORD */}
      {tab === 'usb' && (
        <motion.div {...panelMotion} className="no-print grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          <div className="tactile-panel rounded-2xl p-4 flex flex-col items-center text-center space-y-2">
            <UsbKey3D connected={usbDrives.length > 0} />
            <span className="etched-label text-brass-300">
              {usbDrives.length > 0
                ? `${usbDrives.length} USB DETECTADA (${usbDrives[0].letter})`
                : 'SIN USB CONECTADA'}
            </span>
            <p className="text-[11px] text-slate-400">
              Conecta cualquier memoria USB para convertirla en llave física.
            </p>
          </div>

          <form
            onSubmit={handleChangeCredentials}
            className="lg:col-span-2 p-6 rounded-3xl tactile-panel space-y-5"
          >
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-ivory-100 flex items-center gap-2">
                <Key size={20} weight="duotone" className="text-brass-400" />
                Contraseña maestra y llave física USB
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Estado actual:{' '}
                <strong className="text-ivory-100">
                  {summary.requiresKeyfile
                    ? `Contraseña + llave USB${summary.keyfileHint ? ` (${summary.keyfileHint})` : ''}`
                    : 'Solo contraseña maestra'}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={refreshUsb}
              className="text-xs text-slate-400 hover:text-ivory-100 flex items-center gap-1"
            >
              <ArrowsClockwise size={14} weight="duotone" />
              {usbDrives.length} USB
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <TactileInput
              label="Nueva contraseña maestra"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <TactileInput
              label="Confirmar contraseña"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <div className="tactile-slot rounded-xl p-4 space-y-3">
            <TactileSwitch
              checked={useKeyfile}
              onChange={setUseKeyfile}
              title="Pedir también un archivo llave en USB para abrir"
            />

            {useKeyfile && (
              <div className="space-y-2.5 pt-2 border-t border-vault-800">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const p = await window.vaultApi.createKeyfileDialog(usbDrives[0]?.rootPath);
                      if (p) setNewKeyfilePath(p);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-brass-500/15 hover:bg-brass-500/25 border border-brass-500/35 text-xs text-brass-300 flex items-center gap-1.5"
                  >
                    <FileLock size={15} weight="duotone" />
                    Crear archivo llave {usbDrives[0] ? `en USB ${usbDrives[0].letter}` : ''}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const p = await window.vaultApi.pickKeyfileDialog(usbDrives[0]?.rootPath);
                      if (p) setNewKeyfilePath(p);
                    }}
                    className="btn-titanium px-3 py-1.5 rounded-lg text-xs"
                  >
                    Elegir archivo existente
                  </button>
                </div>
                {newKeyfilePath && (
                  <p className="text-xs font-mono text-brass-300 truncate">{newKeyfilePath}</p>
                )}
                <TactileInput
                  label="Etiqueta de tu USB"
                  type="text"
                  value={newKeyfileHint}
                  onChange={(e) => setNewKeyfileHint(e.target.value)}
                  placeholder="Nombre de tu USB para recordarla"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="btn-brass px-5 py-2.5 rounded-lg font-display text-sm font-bold"
          >
            {busy ? 'Actualizando...' : 'Guardar cambios'}
          </button>
          </form>
        </motion.div>
      )}

      {/* TAB: DURESS VAULT */}
      {tab === 'duress' && (
        <motion.form
          {...panelMotion}
          onSubmit={handleSetupDuress}
          className="no-print p-6 rounded-3xl tactile-panel space-y-5"
        >
          <TwinSlots />
          <div>
            <h3 className="font-display text-lg font-bold text-ivory-100 flex items-center gap-2">
              <Ghost size={20} weight="duotone" className="text-brass-400" />
              Caja fuerte señuelo (negación plausible)
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Crea una segunda contraseña que abre cuentas falsas creíbles dentro del mismo archivo
              cifrado, por si alguna vez alguien te obliga a abrir la app. Nadie puede detectar que
              existe tu caja fuerte real.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <TactileInput
              label="Contraseña señuelo (distinta a la real)"
              type="password"
              value={duressPassword}
              onChange={(e) => setDuressPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
            />
            <TactileInput
              label="Confirmar contraseña"
              type="password"
              value={duressConfirm}
              onChange={(e) => setDuressConfirm(e.target.value)}
              placeholder="Repítela"
            />
          </div>

          {summary.requiresKeyfile && (
            <div className="tactile-slot rounded-xl p-3.5 flex items-center justify-between gap-3">
              <span className="text-xs font-mono text-brass-300 truncate">
                {duressKeyfilePath || 'Adjunta tu archivo llave USB actual...'}
              </span>
              <button
                type="button"
                onClick={async () => {
                  const p = await window.vaultApi.pickKeyfileDialog(usbDrives[0]?.rootPath);
                  if (p) setDuressKeyfilePath(p);
                }}
                className="btn-titanium px-3 py-1.5 rounded-lg text-xs shrink-0"
              >
                Elegir archivo llave
              </button>
            </div>
          )}

          <TactileSwitch
            checked={duressSampleEntries}
            onChange={setDuressSampleEntries}
            title="Incluir 2 cuentas de ejemplo creíbles"
            description="Puedes editarlas luego entrando con la contraseña señuelo."
          />

          <button
            type="submit"
            disabled={busy}
            className="btn-brass px-5 py-2.5 rounded-lg font-display text-sm font-bold"
          >
            {busy ? 'Guardando...' : 'Activar caja fuerte señuelo'}
          </button>
        </motion.form>
      )}

      {/* TAB: PNG STEGO */}
      {tab === 'stego' && (
        <motion.div {...panelMotion} className="no-print p-6 rounded-3xl tactile-panel space-y-5">
          <PixelStego />
          <div>
            <h3 className="font-display text-lg font-bold text-ivory-100 flex items-center gap-2">
              <ImageSquare size={20} weight="duotone" className="text-brass-400" />
              Respaldo invisible en foto PNG
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Esconde una copia cifrada de tu caja fuerte dentro de los píxeles de una imagen PNG
              normal. A simple vista es solo una foto y sigue protegida con tu contraseña maestra.
            </p>
          </div>

          <div className="tactile-slot rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="etched-label">Imagen PNG base</span>
              <div className="flex gap-2">
                {carrierPngPath && (
                  <button
                    type="button"
                    onClick={() => setCarrierPngPath(null)}
                    className="text-xs text-slate-400 hover:text-ivory-100"
                  >
                    Usar automática
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const p = await window.vaultApi.pickPngDialog();
                    if (p) setCarrierPngPath(p);
                  }}
                  className="btn-titanium px-3 py-1.5 rounded-lg text-xs"
                >
                  Elegir mi propia PNG
                </button>
              </div>
            </div>
            <p className="text-xs font-mono text-slate-400 truncate">
              {carrierPngPath || 'Automática: se creará una imagen abstracta PNG de 900×700 offline.'}
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleExportStego}
            className="btn-brass px-5 py-2.5 rounded-lg font-display text-sm font-bold flex items-center gap-2"
          >
            <ImageSquare size={17} weight="duotone" />
            {busy ? 'Ocultando respaldo...' : 'Guardar respaldo en foto (.png)'}
          </button>
        </motion.div>
      )}

      {/* TAB: PREFERENCES */}
      {tab === 'preferences' && (
        <motion.div {...panelMotion} className="no-print p-6 rounded-3xl tactile-panel space-y-6">
          <h3 className="font-display text-lg font-bold text-ivory-100">Preferencias de sesión</h3>

          <TactileSlider
            label="Bloqueo automático por inactividad"
            valueLabel={`${autoLockMinutes} min`}
            min={1}
            max={30}
            value={autoLockMinutes}
            onChange={setAutoLockMinutes}
          />

          <TactileSlider
            label="Borrado automático del portapapeles"
            valueLabel={`${clipboardSeconds} s`}
            min={5}
            max={60}
            step={5}
            value={clipboardSeconds}
            onChange={setClipboardSeconds}
          />

          <div className="pt-2 border-t border-white/[0.06]">
            <TactileSwitch
              checked={blurOnBlur}
              onChange={setBlurOnBlur}
              title="Proteger contra miradas"
              description="Difumina contraseñas visibles si cambias a otra ventana"
            />
          </div>

          <button
            type="button"
            onClick={handleSavePrefs}
            className="btn-brass px-5 py-2.5 rounded-lg font-display text-sm font-bold"
          >
            Guardar preferencias
          </button>
        </motion.div>
      )}
      </div>
    </SmoothScroll>
  );
};
