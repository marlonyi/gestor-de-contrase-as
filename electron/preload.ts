import { contextBridge, ipcRenderer } from 'electron';
import type { PasswordGeneratorOptions } from '../src/core/passwordTools';
import type { TotpCodeResult } from '../src/core/totp';
import type {
  GeneratedShareOutput,
  PasswordHealthReport,
  RemovableDriveInfo,
  VaultEntry,
  VaultSettings,
} from '../src/core/types';
import type { BackupStatus, VaultHeaderSummary } from './ipcHandlers';

export interface UnlockedResponse {
  summary: VaultHeaderSummary;
  entries: VaultEntry[];
  settings: VaultSettings;
}

export interface VaultApi {
  getLastVault: () => Promise<VaultHeaderSummary | null>;
  getDefaultVaultPath: (vaultName?: string) => Promise<string>;
  listUsbDrives: () => Promise<RemovableDriveInfo[]>;
  openVaultDialog: () => Promise<VaultHeaderSummary | null>;
  saveNewVaultDialog: (defaultName?: string) => Promise<string | null>;
  pickKeyfileDialog: (initialDir?: string) => Promise<string | null>;
  createKeyfileDialog: (initialDir?: string) => Promise<string | null>;
  pickShareFilesDialog: () => Promise<string[]>;
  saveShareFileDialog: (
    shareIndex: number,
    vaultName: string,
    shareString: string
  ) => Promise<boolean>;

  createVault: (args: {
    filePath: string;
    vaultName: string;
    masterPassword: string;
    keyfilePath?: string | null;
    keyfileHint?: string;
  }) => Promise<UnlockedResponse>;

  unlockVault: (args: {
    filePath: string;
    masterPassword: string;
    keyfilePath?: string | null;
  }) => Promise<UnlockedResponse>;

  lockVault: () => Promise<boolean>;
  touchActivity: () => Promise<boolean>;

  saveEntry: (
    entry: Omit<VaultEntry, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<{ entries: VaultEntry[]; summary: VaultHeaderSummary }>;
  deleteEntry: (
    entryId: string
  ) => Promise<{ entries: VaultEntry[]; summary: VaultHeaderSummary }>;
  restoreEntry: (
    entryId: string
  ) => Promise<{ entries: VaultEntry[]; summary: VaultHeaderSummary }>;
  purgeEntryPermanent: (args: {
    entryId?: string;
    purgeAll?: boolean;
    masterPassword: string;
    keyfilePath?: string | null;
  }) => Promise<{ entries: VaultEntry[]; summary: VaultHeaderSummary }>;
  toggleFavorite: (entryId: string) => Promise<VaultEntry[]>;

  copySecret: (secret: string) => Promise<number>;
  updateSettings: (partial: Partial<VaultSettings>) => Promise<VaultSettings>;

  generatePassword: (
    options: PasswordGeneratorOptions
  ) => Promise<{ password: string; entropyBits: number }>;
  generatePassphrase: (
    wordCount: number
  ) => Promise<{ password: string; entropyBits: number }>;
  auditHealth: () => Promise<PasswordHealthReport>;

  changeMasterCredentials: (args: {
    newMasterPassword: string;
    newKeyfilePath?: string | null;
    newKeyfileHint?: string;
  }) => Promise<VaultHeaderSummary>;

  setupShamirShares: (args: {
    totalShares: number;
    threshold: number;
  }) => Promise<{ summary: VaultHeaderSummary; shares: GeneratedShareOutput[] }>;
  verifyShamirDryRun: (shareStrings: string[]) => Promise<boolean>;
  recoverVaultWithShares: (args: {
    filePath: string;
    shareStrings: string[];
    newMasterPassword: string;
    newKeyfilePath?: string | null;
    newKeyfileHint?: string;
  }) => Promise<UnlockedResponse>;

  generateTotp: (secretOrUri: string) => Promise<TotpCodeResult>;
  setupDuressVault: (args: {
    duressPassword: string;
    keyfilePath?: string | null;
    sampleEntries?: boolean;
  }) => Promise<VaultHeaderSummary>;
  pickPngDialog: () => Promise<string | null>;
  exportVaultToPng: (args: { carrierPngPath?: string | null }) => Promise<string | null>;
  importVaultFromPng: () => Promise<VaultHeaderSummary | null>;

  getBackupStatus: () => Promise<BackupStatus>;
  chooseBackupFolder: () => Promise<BackupStatus | null>;
  runBackupNow: () => Promise<BackupStatus>;
  disableBackup: () => Promise<BackupStatus>;
  onBackupStatus: (callback: (status: BackupStatus) => void) => () => void;

  onVaultLocked: (callback: (reason: 'manual' | 'timeout' | 'system') => void) => () => void;
  onClipboardCountdown: (callback: (secondsLeft: number) => void) => () => void;
}

const vaultApi: VaultApi = {
  getLastVault: () => ipcRenderer.invoke('system:get-last-vault'),
  getDefaultVaultPath: (vaultName) => ipcRenderer.invoke('system:get-default-vault-path', vaultName),
  listUsbDrives: () => ipcRenderer.invoke('system:list-usb-drives'),
  openVaultDialog: () => ipcRenderer.invoke('dialog:open-vault'),
  saveNewVaultDialog: (defaultName) => ipcRenderer.invoke('dialog:save-new-vault', defaultName),
  pickKeyfileDialog: (initialDir) => ipcRenderer.invoke('dialog:pick-keyfile', initialDir),
  createKeyfileDialog: (initialDir) => ipcRenderer.invoke('dialog:create-keyfile', initialDir),
  pickShareFilesDialog: () => ipcRenderer.invoke('dialog:pick-share-files'),
  saveShareFileDialog: (shareIndex, vaultName, shareString) =>
    ipcRenderer.invoke('dialog:save-share-file', shareIndex, vaultName, shareString),

  createVault: (args) => ipcRenderer.invoke('vault:create', args),
  unlockVault: (args) => ipcRenderer.invoke('vault:unlock', args),
  lockVault: () => ipcRenderer.invoke('vault:lock'),
  touchActivity: () => ipcRenderer.invoke('vault:touch'),

  saveEntry: (entry) => ipcRenderer.invoke('entries:save', entry),
  deleteEntry: (entryId) => ipcRenderer.invoke('entries:delete', entryId),
  restoreEntry: (entryId) => ipcRenderer.invoke('entries:restore', entryId),
  purgeEntryPermanent: (args) => ipcRenderer.invoke('entries:purge-permanent', args),
  toggleFavorite: (entryId) => ipcRenderer.invoke('entries:toggle-favorite', entryId),

  copySecret: (secret) => ipcRenderer.invoke('clipboard:copy-secret', secret),
  updateSettings: (partial) => ipcRenderer.invoke('settings:update', partial),

  generatePassword: (options) => ipcRenderer.invoke('tools:generate-password', options),
  generatePassphrase: (wordCount) => ipcRenderer.invoke('tools:generate-passphrase', wordCount),
  auditHealth: () => ipcRenderer.invoke('tools:audit-health'),

  changeMasterCredentials: (args) => ipcRenderer.invoke('security:change-credentials', args),
  setupShamirShares: (args) => ipcRenderer.invoke('shamir:setup', args),
  verifyShamirDryRun: (shareStrings) => ipcRenderer.invoke('shamir:verify-dry-run', shareStrings),
  recoverVaultWithShares: (args) => ipcRenderer.invoke('shamir:recover-vault', args),

  generateTotp: (secretOrUri) => ipcRenderer.invoke('totp:generate', secretOrUri),
  setupDuressVault: (args) => ipcRenderer.invoke('security:setup-duress', args),
  pickPngDialog: () => ipcRenderer.invoke('dialog:pick-png'),
  exportVaultToPng: (args) => ipcRenderer.invoke('stego:export-png', args),
  importVaultFromPng: () => ipcRenderer.invoke('stego:import-png'),

  getBackupStatus: () => ipcRenderer.invoke('backup:status'),
  chooseBackupFolder: () => ipcRenderer.invoke('backup:choose-folder'),
  runBackupNow: () => ipcRenderer.invoke('backup:run-now'),
  disableBackup: () => ipcRenderer.invoke('backup:disable'),
  onBackupStatus: (callback) => {
    const listener = (_ev: Electron.IpcRendererEvent, status: BackupStatus) => callback(status);
    ipcRenderer.on('vault:backup-status', listener);
    return () => ipcRenderer.removeListener('vault:backup-status', listener);
  },

  onVaultLocked: (callback) => {
    const listener = (_ev: Electron.IpcRendererEvent, reason: 'manual' | 'timeout' | 'system') =>
      callback(reason);
    ipcRenderer.on('vault:locked', listener);
    return () => ipcRenderer.removeListener('vault:locked', listener);
  },
  onClipboardCountdown: (callback) => {
    const listener = (_ev: Electron.IpcRendererEvent, secondsLeft: number) => callback(secondsLeft);
    ipcRenderer.on('vault:clipboard-countdown', listener);
    return () => ipcRenderer.removeListener('vault:clipboard-countdown', listener);
  },
};

contextBridge.exposeInMainWorld('vaultApi', vaultApi);
