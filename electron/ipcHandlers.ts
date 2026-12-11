import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { app, BrowserWindow, clipboard, dialog, ipcMain } from 'electron';
import QRCode from 'qrcode';
import { zeroize } from '../src/core/crypto';
import {
  auditVaultHealth,
  calculateEntropyBits,
  generatePassphrase,
  generatePassword,
  type PasswordGeneratorOptions,
} from '../src/core/passwordTools';
import type {
  GeneratedShareOutput,
  VaultEntry,
  VaultFile,
  VaultPayload,
  VaultSettings,
} from '../src/core/types';
import { embedVaultInPng, extractVaultFromPng, generateCarrierPng } from '../src/core/stegoPng';
import { generateTotpCode } from '../src/core/totp';
import {
  changeMasterCredentials,
  createVault,
  encryptVaultPayload,
  recoverVaultWithShares,
  setupDuressVault,
  setupRecoveryShares,
  unlockVault,
  validateVaultStructure,
  verifyActivePassword,
  verifyRecoverySharesDryRun,
} from '../src/core/vault';
import { copyVaultToFolder, isSameFolder } from './backup';
import {
  createKeyfileAtPath,
  listRemovableDrives,
  loadAppConfig,
  readKeyfileBytes,
  readVaultFile,
  saveAppConfig,
  writeVaultFileAtomic,
  type BackupConfig,
} from './storage';

interface ActiveSession {
  filePath: string;
  vaultFile: VaultFile;
  dek: Buffer;
  payload: VaultPayload;
  activeSlotIndex: 0 | 1;
}

export interface VaultHeaderSummary {
  filePath: string;
  vaultId: string;
  vaultName: string;
  requiresKeyfile: boolean;
  keyfileHint?: string;
  updatedAt: string;
  recovery?: {
    enabled: boolean;
    version: number;
    threshold: number;
    totalShares: number;
    createdAt: string;
  };
}

export interface BackupStatus extends Partial<BackupConfig> {
  enabled: boolean;
}

let activeSession: ActiveSession | null = null;
let backupQueue: Promise<unknown> = Promise.resolve();
let autoLockTimer: NodeJS.Timeout | null = null;
let clipboardTimer: NodeJS.Timeout | null = null;
let clipboardInterval: NodeJS.Timeout | null = null;
let lastCopiedHash: string | null = null;

function getMainWindow(): BrowserWindow | null {
  const windows = BrowserWindow.getAllWindows();
  return windows.length > 0 ? windows[0] : null;
}

function summarizeHeader(filePath: string, vaultFile: VaultFile): VaultHeaderSummary {
  const h = vaultFile.header;
  return {
    filePath,
    vaultId: h.vaultId,
    vaultName: h.vaultName,
    requiresKeyfile: h.requiresKeyfile,
    keyfileHint: h.keyfileHint,
    updatedAt: h.updatedAt,
    recovery: h.recovery
      ? {
          enabled: h.recovery.enabled,
          version: h.recovery.version,
          threshold: h.recovery.threshold,
          totalShares: h.recovery.totalShares,
          createdAt: h.recovery.createdAt,
        }
      : undefined,
  };
}

function clearClipboardTimers(): void {
  if (clipboardTimer) {
    clearTimeout(clipboardTimer);
    clipboardTimer = null;
  }
  if (clipboardInterval) {
    clearInterval(clipboardInterval);
    clipboardInterval = null;
  }
}

export function clearClipboardIfOwned(): void {
  clearClipboardTimers();
  if (!lastCopiedHash) return;
  try {
    const current = clipboard.readText();
    const currentHash = crypto.createHash('sha256').update(current).digest('hex');
    if (currentHash === lastCopiedHash) {
      clipboard.clear();
    }
  } finally {
    lastCopiedHash = null;
    getMainWindow()?.webContents.send('vault:clipboard-countdown', 0);
  }
}

export function lockActiveVault(reason: 'manual' | 'timeout' | 'system' = 'manual'): void {
  if (autoLockTimer) {
    clearTimeout(autoLockTimer);
    autoLockTimer = null;
  }
  clearClipboardIfOwned();

  if (activeSession) {
    zeroize(activeSession.dek);
    activeSession.payload.entries = [];
    activeSession = null;
  }

  getMainWindow()?.webContents.send('vault:locked', reason);
}

function resetAutoLockTimer(): void {
  if (autoLockTimer) {
    clearTimeout(autoLockTimer);
    autoLockTimer = null;
  }
  if (!activeSession) return;
  const minutes = Math.max(1, activeSession.payload.settings.autoLockMinutes || 5);
  autoLockTimer = setTimeout(() => {
    lockActiveVault('timeout');
  }, minutes * 60 * 1000);
}

function requireSession(): ActiveSession {
  if (!activeSession) {
    throw new Error('La bóveda está bloqueada. Desbloquéala primero.');
  }
  resetAutoLockTimer();
  return activeSession;
}

async function getBackupStatus(vaultId: string): Promise<BackupStatus> {
  const config = (await loadAppConfig(app.getPath('userData'))).backups?.[vaultId];
  return config ? { enabled: true, ...config } : { enabled: false };
}

async function setBackupConfig(vaultId: string, config: BackupConfig | null): Promise<void> {
  const userData = app.getPath('userData');
  const backups = { ...(await loadAppConfig(userData)).backups };
  if (config) backups[vaultId] = config;
  else delete backups[vaultId];
  await saveAppConfig(userData, { backups });
}

/** Nunca lanza: un fallo de la copia no puede impedir que se guarde la bóveda. */
function runBackup(filePath: string, vaultFile: VaultFile): Promise<BackupStatus> {
  const task = async (): Promise<BackupStatus> => {
    const { vaultId } = vaultFile.header;
    const current = await getBackupStatus(vaultId);
    if (!current.enabled || !current.folder) return { enabled: false };

    let next: BackupConfig;
    try {
      const target = await copyVaultToFolder(vaultFile, filePath, current.folder);
      next = { folder: current.folder, filePath: target, lastSuccessAt: new Date().toISOString() };
    } catch (error) {
      next = {
        folder: current.folder,
        filePath: current.filePath,
        lastSuccessAt: current.lastSuccessAt,
        error: (error as Error).message,
      };
    }
    await setBackupConfig(vaultId, next);
    const status: BackupStatus = { enabled: true, ...next };
    getMainWindow()?.webContents.send('vault:backup-status', status);
    return status;
  };

  // En serie, para que dos guardados seguidos no escriban a la vez
  const result = backupQueue.then(task).catch(
    (error): BackupStatus => ({ enabled: true, error: (error as Error).message })
  );
  backupQueue = result;
  return result;
}

/** Guarda la bóveda en el disco y actualiza su copia automática. */
async function saveVault(filePath: string, vaultFile: VaultFile): Promise<void> {
  await writeVaultFileAtomic(filePath, vaultFile);
  await runBackup(filePath, vaultFile);
}

async function persistActiveSession(): Promise<void> {
  const session = requireSession();
  const updated = encryptVaultPayload(
    session.vaultFile.header,
    session.dek,
    session.payload,
    session.vaultFile,
    session.activeSlotIndex
  );
  await saveVault(session.filePath, updated);
  session.vaultFile = updated;
}

async function attachQrCodes(shares: GeneratedShareOutput[]): Promise<GeneratedShareOutput[]> {
  return Promise.all(
    shares.map(async (share) => ({
      ...share,
      qrDataUrl: await QRCode.toDataURL(share.shareString, {
        width: 300,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#0c1117',
          light: '#ffffff',
        },
      }),
    }))
  );
}

export function registerIpcHandlers(): void {
  // --- File Dialogs & System ---
  ipcMain.handle('system:get-last-vault', async () => {
    const cfg = await loadAppConfig(app.getPath('userData'));
    if (!cfg.lastVaultPath) return null;
    try {
      const vaultFile = await readVaultFile(cfg.lastVaultPath);
      return summarizeHeader(cfg.lastVaultPath, vaultFile);
    } catch {
      return null;
    }
  });

  ipcMain.handle('system:get-default-vault-path', async (_ev, vaultName?: string) => {
    const safeName = (vaultName || 'mi-caja-fuerte')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'mi-caja-fuerte';
    return path.join(app.getPath('documents'), 'AegisVault', `${safeName}.aegis`);
  });

  ipcMain.handle('system:list-usb-drives', async () => {
    return listRemovableDrives();
  });

  ipcMain.handle('dialog:open-vault', async () => {
    const win = getMainWindow();
    const res = await dialog.showOpenDialog(win ?? undefined!, {
      title: 'Seleccionar archivo de bóveda AegisVault',
      filters: [{ name: 'Bóveda AegisVault', extensions: ['aegis'] }],
      properties: ['openFile'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const filePath = res.filePaths[0];
    const vaultFile = await readVaultFile(filePath);
    await saveAppConfig(app.getPath('userData'), { lastVaultPath: filePath });
    return summarizeHeader(filePath, vaultFile);
  });

  ipcMain.handle('dialog:save-new-vault', async (_ev, defaultName?: string) => {
    const win = getMainWindow();
    const safeName = (defaultName || 'mi-boveda').replace(/[^a-zA-Z0-9_-]/g, '_');
    const res = await dialog.showSaveDialog(win ?? undefined!, {
      title: 'Guardar nueva bóveda AegisVault',
      defaultPath: path.join(app.getPath('documents'), `${safeName}.aegis`),
      filters: [{ name: 'Bóveda AegisVault', extensions: ['aegis'] }],
    });
    return res.canceled ? null : res.filePath ?? null;
  });

  ipcMain.handle('dialog:pick-keyfile', async (_ev, initialDir?: string) => {
    const win = getMainWindow();
    const res = await dialog.showOpenDialog(win ?? undefined!, {
      title: 'Seleccionar llave física (archivo keyfile en USB)',
      defaultPath: initialDir || undefined,
      properties: ['openFile'],
    });
    return res.canceled || res.filePaths.length === 0 ? null : res.filePaths[0];
  });

  ipcMain.handle('dialog:create-keyfile', async (_ev, initialDir?: string) => {
    const win = getMainWindow();
    const defaultDir = initialDir || app.getPath('documents');
    const res = await dialog.showSaveDialog(win ?? undefined!, {
      title: 'Generar nueva llave física (.keyfile) en USB',
      defaultPath: path.join(defaultDir, 'aegis-usb.keyfile'),
      filters: [{ name: 'Llave física AegisVault', extensions: ['keyfile'] }],
    });
    if (res.canceled || !res.filePath) return null;
    const bytes = await createKeyfileAtPath(res.filePath);
    zeroize(bytes);
    return res.filePath;
  });

  ipcMain.handle('dialog:pick-share-files', async () => {
    const win = getMainWindow();
    const res = await dialog.showOpenDialog(win ?? undefined!, {
      title: 'Importar fragmentos de recuperación (.share)',
      filters: [{ name: 'Fragmentos Shamir AegisVault', extensions: ['share', 'txt'] }],
      properties: ['openFile', 'multiSelections'],
    });
    if (res.canceled || res.filePaths.length === 0) return [];
    const contents = await Promise.all(res.filePaths.map((p) => fs.readFile(p, 'utf8')));
    return contents.map((c) => c.trim()).filter(Boolean);
  });

  ipcMain.handle('dialog:save-share-file', async (_ev, shareIndex: number, vaultName: string, shareString: string) => {
    const win = getMainWindow();
    const safeName = vaultName.replace(/[^a-zA-Z0-9_-]/g, '_');
    const res = await dialog.showSaveDialog(win ?? undefined!, {
      title: `Guardar fragmento n.º ${shareIndex}`,
      defaultPath: path.join(app.getPath('documents'), `${safeName}_fragmento_${shareIndex}.share`),
      filters: [{ name: 'Fragmento Shamir', extensions: ['share'] }],
    });
    if (res.canceled || !res.filePath) return false;
    await fs.writeFile(res.filePath, shareString, 'utf8');
    return true;
  });

  // --- Vault Lifecycle ---
  ipcMain.handle(
    'vault:create',
    async (
      _ev,
      args: {
        filePath: string;
        vaultName: string;
        masterPassword: string;
        keyfilePath?: string | null;
        keyfileHint?: string;
      }
    ) => {
      lockActiveVault('manual');
      let keyfileBytes: Buffer | null = null;
      try {
        if (args.keyfilePath) {
          keyfileBytes = await readKeyfileBytes(args.keyfilePath);
        }
        const session = createVault({
          vaultName: args.vaultName,
          masterPassword: args.masterPassword,
          keyfileBytes,
          keyfileHint: args.keyfileHint,
        });
        await saveVault(args.filePath, session.vaultFile);
        await saveAppConfig(app.getPath('userData'), { lastVaultPath: args.filePath });

        activeSession = {
          filePath: args.filePath,
          vaultFile: session.vaultFile,
          dek: session.dek,
          payload: session.payload,
          activeSlotIndex: session.activeSlotIndex,
        };
        resetAutoLockTimer();

        return {
          summary: summarizeHeader(args.filePath, session.vaultFile),
          entries: session.payload.entries,
          settings: session.payload.settings,
        };
      } finally {
        zeroize(keyfileBytes);
      }
    }
  );

  ipcMain.handle(
    'vault:unlock',
    async (
      _ev,
      args: { filePath: string; masterPassword: string; keyfilePath?: string | null }
    ) => {
      lockActiveVault('manual');
      let keyfileBytes: Buffer | null = null;
      try {
        const vaultFile = await readVaultFile(args.filePath);
        if (args.keyfilePath) {
          keyfileBytes = await readKeyfileBytes(args.keyfilePath);
        }
        const session = unlockVault(vaultFile, args.masterPassword, keyfileBytes);
        await saveAppConfig(app.getPath('userData'), { lastVaultPath: args.filePath });

        activeSession = {
          filePath: args.filePath,
          vaultFile: session.vaultFile,
          dek: session.dek,
          payload: session.payload,
          activeSlotIndex: session.activeSlotIndex,
        };
        resetAutoLockTimer();
        void runBackup(args.filePath, session.vaultFile);

        return {
          summary: summarizeHeader(args.filePath, session.vaultFile),
          entries: session.payload.entries,
          settings: session.payload.settings,
        };
      } finally {
        zeroize(keyfileBytes);
      }
    }
  );

  ipcMain.handle('vault:lock', async () => {
    lockActiveVault('manual');
    return true;
  });

  ipcMain.handle('vault:touch', async () => {
    resetAutoLockTimer();
    return true;
  });

  // --- Entries CRUD ---
  ipcMain.handle(
    'entries:save',
    async (_ev, entryInput: Omit<VaultEntry, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const session = requireSession();
      const now = new Date().toISOString();

      if (entryInput.id) {
        const idx = session.payload.entries.findIndex((e) => e.id === entryInput.id);
        if (idx === -1) throw new Error('Entrada no encontrada.');
        const prev = session.payload.entries[idx];
        const passwordChanged = entryInput.password !== prev.password;
        const updated: VaultEntry = {
          ...prev,
          ...entryInput,
          id: prev.id,
          createdAt: prev.createdAt,
          updatedAt: now,
          passwordUpdatedAt: passwordChanged ? now : prev.passwordUpdatedAt ?? prev.updatedAt,
        };
        session.payload.entries[idx] = updated;
      } else {
        const created: VaultEntry = {
          ...entryInput,
          id: crypto.randomUUID(),
          tags: entryInput.tags ?? [],
          favorite: Boolean(entryInput.favorite),
          createdAt: now,
          updatedAt: now,
          passwordUpdatedAt: entryInput.password ? now : undefined,
        };
        session.payload.entries.unshift(created);
      }

      await persistActiveSession();
      return {
        entries: session.payload.entries,
        summary: summarizeHeader(session.filePath, session.vaultFile),
      };
    }
  );

  // Soft-delete: moves entry to encrypted Trash instead of destroying it
  ipcMain.handle('entries:delete', async (_ev, entryId: string) => {
    const session = requireSession();
    const target = session.payload.entries.find((e) => e.id === entryId);
    if (!target) throw new Error('Entrada no encontrada.');
    target.deletedAt = new Date().toISOString();
    target.updatedAt = target.deletedAt;
    await persistActiveSession();
    return {
      entries: session.payload.entries,
      summary: summarizeHeader(session.filePath, session.vaultFile),
    };
  });

  ipcMain.handle('entries:restore', async (_ev, entryId: string) => {
    const session = requireSession();
    const target = session.payload.entries.find((e) => e.id === entryId);
    if (!target) throw new Error('Entrada no encontrada.');
    delete target.deletedAt;
    target.updatedAt = new Date().toISOString();
    await persistActiveSession();
    return {
      entries: session.payload.entries,
      summary: summarizeHeader(session.filePath, session.vaultFile),
    };
  });

  // Permanent purge: requires cryptographic Master Password re-verification
  ipcMain.handle(
    'entries:purge-permanent',
    async (
      _ev,
      args: {
        entryId?: string;
        purgeAll?: boolean;
        masterPassword: string;
        keyfilePath?: string | null;
      }
    ) => {
      const session = requireSession();
      let keyfileBytes: Buffer | null = null;
      try {
        if (args.keyfilePath) {
          keyfileBytes = await readKeyfileBytes(args.keyfilePath);
        }
        verifyActivePassword(
          session.vaultFile,
          session.activeSlotIndex,
          args.masterPassword,
          keyfileBytes
        );

        if (args.purgeAll) {
          session.payload.entries = session.payload.entries.filter((e) => !e.deletedAt);
        } else if (args.entryId) {
          session.payload.entries = session.payload.entries.filter(
            (e) => !(e.id === args.entryId && e.deletedAt)
          );
        }

        await persistActiveSession();
        return {
          entries: session.payload.entries,
          summary: summarizeHeader(session.filePath, session.vaultFile),
        };
      } finally {
        zeroize(keyfileBytes);
      }
    }
  );

  ipcMain.handle('entries:toggle-favorite', async (_ev, entryId: string) => {
    const session = requireSession();
    const target = session.payload.entries.find((e) => e.id === entryId);
    if (!target) throw new Error('Entrada no encontrada.');
    target.favorite = !target.favorite;
    target.updatedAt = new Date().toISOString();
    await persistActiveSession();
    return session.payload.entries;
  });

  // --- Copia automática ---
  ipcMain.handle('backup:status', async () => {
    const session = requireSession();
    return getBackupStatus(session.vaultFile.header.vaultId);
  });

  ipcMain.handle('backup:choose-folder', async () => {
    const session = requireSession();
    const win = getMainWindow();
    const res = await dialog.showOpenDialog(win ?? undefined!, {
      title: 'Elegir carpeta para la copia automática',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    const folder = res.filePaths[0];
    if (isSameFolder(folder, path.dirname(session.filePath))) {
      throw new Error('Elige una carpeta distinta a la que ya contiene tu bóveda.');
    }
    await setBackupConfig(session.vaultFile.header.vaultId, { folder });
    return runBackup(session.filePath, session.vaultFile);
  });

  ipcMain.handle('backup:run-now', async () => {
    const session = requireSession();
    return runBackup(session.filePath, session.vaultFile);
  });

  ipcMain.handle('backup:disable', async () => {
    const session = requireSession();
    await setBackupConfig(session.vaultFile.header.vaultId, null);
    const status: BackupStatus = { enabled: false };
    getMainWindow()?.webContents.send('vault:backup-status', status);
    return status;
  });

  // --- Clipboard Guard ---
  ipcMain.handle('clipboard:copy-secret', async (_ev, secret: string) => {
    const session = requireSession();
    const seconds = Math.max(5, session.payload.settings.clipboardClearSeconds || 15);

    clearClipboardTimers();
    clipboard.writeText(secret);
    lastCopiedHash = crypto.createHash('sha256').update(secret).digest('hex');

    let remaining = seconds;
    getMainWindow()?.webContents.send('vault:clipboard-countdown', remaining);

    clipboardInterval = setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        getMainWindow()?.webContents.send('vault:clipboard-countdown', remaining);
      }
    }, 1000);

    clipboardTimer = setTimeout(() => {
      clearClipboardIfOwned();
    }, seconds * 1000);

    return seconds;
  });

  // --- Settings & Password Tools ---
  ipcMain.handle('settings:update', async (_ev, partial: Partial<VaultSettings>) => {
    const session = requireSession();
    session.payload.settings = { ...session.payload.settings, ...partial };
    await persistActiveSession();
    resetAutoLockTimer();
    return session.payload.settings;
  });

  ipcMain.handle('tools:generate-password', async (_ev, options: PasswordGeneratorOptions) => {
    const password = generatePassword(options);
    return { password, entropyBits: calculateEntropyBits(password) };
  });

  ipcMain.handle('tools:generate-passphrase', async (_ev, wordCount: number) => {
    const password = generatePassphrase(wordCount, '-');
    return { password, entropyBits: calculateEntropyBits(password) };
  });

  ipcMain.handle('tools:audit-health', async () => {
    const session = requireSession();
    return auditVaultHealth(session.payload.entries);
  });

  // --- Security Center: Master Credentials & USB Keyfile ---
  ipcMain.handle(
    'security:change-credentials',
    async (
      _ev,
      args: {
        newMasterPassword: string;
        newKeyfilePath?: string | null;
        newKeyfileHint?: string;
      }
    ) => {
      const session = requireSession();
      let keyfileBytes: Buffer | null = null;
      try {
        if (args.newKeyfilePath) {
          keyfileBytes = await readKeyfileBytes(args.newKeyfilePath);
        }
        const updated = changeMasterCredentials(
          session.vaultFile,
          session.dek,
          session.payload,
          args.newMasterPassword,
          keyfileBytes,
          args.newKeyfileHint
        );
        await saveVault(session.filePath, updated);
        session.vaultFile = updated;
        session.activeSlotIndex = 0;
        return summarizeHeader(session.filePath, updated);
      } finally {
        zeroize(keyfileBytes);
      }
    }
  );

  // --- Security Center: Shamir's Secret Sharing ---
  ipcMain.handle(
    'shamir:setup',
    async (_ev, args: { totalShares: number; threshold: number }) => {
      const session = requireSession();
      const { updatedVaultFile, shares } = setupRecoveryShares(
        session.vaultFile,
        session.dek,
        session.payload,
        args.totalShares,
        args.threshold,
        session.activeSlotIndex
      );
      await saveVault(session.filePath, updatedVaultFile);
      session.vaultFile = updatedVaultFile;

      const sharesWithQr = await attachQrCodes(shares);
      return {
        summary: summarizeHeader(session.filePath, updatedVaultFile),
        shares: sharesWithQr,
      };
    }
  );

  ipcMain.handle('shamir:verify-dry-run', async (_ev, shareStrings: string[]) => {
    const session = requireSession();
    return verifyRecoverySharesDryRun(session.vaultFile, shareStrings);
  });

  ipcMain.handle(
    'shamir:recover-vault',
    async (
      _ev,
      args: {
        filePath: string;
        shareStrings: string[];
        newMasterPassword: string;
        newKeyfilePath?: string | null;
        newKeyfileHint?: string;
      }
    ) => {
      lockActiveVault('manual');
      let keyfileBytes: Buffer | null = null;
      try {
        const vaultFile = await readVaultFile(args.filePath);
        if (args.newKeyfilePath) {
          keyfileBytes = await readKeyfileBytes(args.newKeyfilePath);
        }
        const recovered = recoverVaultWithShares(
          vaultFile,
          args.shareStrings,
          args.newMasterPassword,
          keyfileBytes,
          args.newKeyfileHint
        );
        await saveVault(args.filePath, recovered.vaultFile);
        await saveAppConfig(app.getPath('userData'), { lastVaultPath: args.filePath });

        activeSession = {
          filePath: args.filePath,
          vaultFile: recovered.vaultFile,
          dek: recovered.dek,
          payload: recovered.payload,
          activeSlotIndex: recovered.activeSlotIndex,
        };
        resetAutoLockTimer();

        return {
          summary: summarizeHeader(args.filePath, recovered.vaultFile),
          entries: recovered.payload.entries,
          settings: recovered.payload.settings,
        };
      } finally {
        zeroize(keyfileBytes);
      }
    }
  );

  // --- TOTP 2FA (Offline RFC 6238) ---
  ipcMain.handle('totp:generate', async (_ev, secretOrUri: string) => {
    requireSession();
    return generateTotpCode(secretOrUri);
  });

  // --- Plausible Deniability: Duress / Decoy Vault ---
  ipcMain.handle(
    'security:setup-duress',
    async (
      _ev,
      args: {
        duressPassword: string;
        keyfilePath?: string | null;
        sampleEntries?: boolean;
      }
    ) => {
      const session = requireSession();
      let keyfileBytes: Buffer | null = null;
      try {
        if (args.keyfilePath) {
          keyfileBytes = await readKeyfileBytes(args.keyfilePath);
        }
        const now = new Date().toISOString();
        const initialEntries: VaultEntry[] = args.sampleEntries
          ? [
              {
                id: crypto.randomUUID(),
                category: 'login',
                title: 'Correo personal secundario',
                username: 'usuario.alt@mail.com',
                password: generatePassword({
                  length: 16,
                  uppercase: true,
                  lowercase: true,
                  numbers: true,
                  symbols: true,
                }),
                url: 'https://mail.example.com',
                tags: ['personal'],
                favorite: true,
                createdAt: now,
                updatedAt: now,
              },
              {
                id: crypto.randomUUID(),
                category: 'note',
                title: 'Notas de trabajo',
                notes: 'Recordar renovar suscripción de streaming y revisar facturas del mes.',
                tags: ['notas'],
                favorite: false,
                createdAt: now,
                updatedAt: now,
              },
            ]
          : [];

        const { updatedVaultFile, activeSlotIndex } = setupDuressVault(
          session.vaultFile,
          session.dek,
          session.payload,
          session.activeSlotIndex,
          args.duressPassword,
          keyfileBytes,
          initialEntries
        );
        await saveVault(session.filePath, updatedVaultFile);
        session.vaultFile = updatedVaultFile;
        session.activeSlotIndex = activeSlotIndex;
        return summarizeHeader(session.filePath, updatedVaultFile);
      } finally {
        zeroize(keyfileBytes);
      }
    }
  );

  // --- Cryptographic PNG Steganography ---
  ipcMain.handle('dialog:pick-png', async () => {
    const win = getMainWindow();
    const res = await dialog.showOpenDialog(win ?? undefined!, {
      title: 'Seleccionar imagen PNG portadora (8-bit RGB/RGBA)',
      filters: [{ name: 'Imagen PNG', extensions: ['png'] }],
      properties: ['openFile'],
    });
    return res.canceled || res.filePaths.length === 0 ? null : res.filePaths[0];
  });

  ipcMain.handle('stego:export-png', async (_ev, args: { carrierPngPath?: string | null }) => {
    const session = requireSession();
    const win = getMainWindow();
    const safeName = session.vaultFile.header.vaultName.replace(/[^a-zA-Z0-9_-]/g, '_');

    const saveRes = await dialog.showSaveDialog(win ?? undefined!, {
      title: 'Guardar respaldo invisible en imagen PNG',
      defaultPath: path.join(app.getPath('pictures'), `${safeName}_wallpaper.png`),
      filters: [{ name: 'Imagen PNG', extensions: ['png'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) return null;

    const vaultBytes = Buffer.from(JSON.stringify(session.vaultFile), 'utf8');
    const carrierBytes = args.carrierPngPath
      ? await fs.readFile(args.carrierPngPath)
      : generateCarrierPng(900, 700);

    const stegoPng = embedVaultInPng(carrierBytes, vaultBytes);
    await fs.writeFile(saveRes.filePath, stegoPng);
    return saveRes.filePath;
  });

  ipcMain.handle('stego:import-png', async () => {
    const win = getMainWindow();
    const openRes = await dialog.showOpenDialog(win ?? undefined!, {
      title: 'Seleccionar imagen PNG con bóveda oculta',
      filters: [{ name: 'Imagen PNG', extensions: ['png'] }],
      properties: ['openFile'],
    });
    if (openRes.canceled || openRes.filePaths.length === 0) return null;

    const stegoBytes = await fs.readFile(openRes.filePaths[0]);
    const extractedBytes = extractVaultFromPng(stegoBytes);
    const parsedVault = JSON.parse(extractedBytes.toString('utf8')) as VaultFile;
    validateVaultStructure(parsedVault);

    const safeName = parsedVault.header.vaultName.replace(/[^a-zA-Z0-9_-]/g, '_');
    const saveRes = await dialog.showSaveDialog(win ?? undefined!, {
      title: 'Guardar bóveda .aegis extraída de la imagen',
      defaultPath: path.join(app.getPath('documents'), `${safeName}_extraida.aegis`),
      filters: [{ name: 'Bóveda AegisVault', extensions: ['aegis'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) return null;

    await writeVaultFileAtomic(saveRes.filePath, parsedVault);
    await saveAppConfig(app.getPath('userData'), { lastVaultPath: saveRes.filePath });
    return summarizeHeader(saveRes.filePath, parsedVault);
  });
}
