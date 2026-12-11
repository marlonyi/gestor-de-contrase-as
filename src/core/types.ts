export const VAULT_MAGIC = 'AEGISVAULT_V1' as const;
export const VAULT_FORMAT_VERSION = 1 as const;
export const SHARE_PREFIX = 'AEGIS-SHARE-V1' as const;

export interface KdfParams {
  algorithm: 'argon2id';
  m: number; // memory in KiB (e.g. 65536 = 64 MiB)
  t: number; // time cost / iterations (e.g. 3)
  p: number; // parallelism (e.g. 1)
  dkLen: number; // derived key length in bytes (32)
}

export interface WrappedKey {
  iv: string; // base64 (12 bytes)
  ciphertext: string; // base64 (32 bytes)
  authTag: string; // base64 (16 bytes)
}

export interface RecoveryMetadata {
  enabled: boolean;
  version: number;
  threshold: number;
  totalShares: number;
  createdAt: string;
  wrappedDekRecovery: WrappedKey;
}

export interface VaultHeader {
  magic: typeof VAULT_MAGIC;
  version: typeof VAULT_FORMAT_VERSION;
  vaultId: string;
  vaultName: string;
  createdAt: string;
  updatedAt: string;
  kdfSalt: string; // base64 (32 bytes)
  kdfParams: KdfParams;
  requiresKeyfile: boolean;
  keyfileHint?: string;
  wrappedDekPrimary: WrappedKey;
  recovery?: RecoveryMetadata;
}

export interface VaultSlot {
  wrappedDek: WrappedKey;
  iv: string; // base64 (12 bytes)
  ciphertext: string; // base64 (padded to uniform 64 KiB bucket)
  authTag: string; // base64 (16 bytes)
}

export interface VaultFile {
  header: VaultHeader;
  // Plausible-deniability container: always 2 indistinguishable fixed-size slots.
  // Legacy v1 fields (iv/ciphertext/authTag) remain optional for backward compatibility.
  slots?: [VaultSlot, VaultSlot];
  iv?: string; // legacy v1
  ciphertext?: string; // legacy v1
  authTag?: string; // legacy v1
}

export type EntryCategory = 'login' | 'card' | 'note' | 'identity';

export type CardType = 'credit' | 'debit';

export interface VaultEntry {
  id: string;
  category: EntryCategory;
  title: string;
  username?: string;
  password?: string;
  totpSecret?: string;
  url?: string;
  /** Logo subido por la persona, como imagen embebida (data URL). */
  logo?: string;
  notes?: string;
  cardType?: CardType;
  /** Color elegido para la tarjeta (#RRGGBB); si falta, se usa el del banco. */
  cardColor?: string;
  cardHolder?: string;
  cardNumber?: string;
  cardExpiry?: string;
  cardCvv?: string;
  fullName?: string;
  email?: string;
  phone?: string;
  documentId?: string;
  tags: string[];
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
  passwordUpdatedAt?: string;
  deletedAt?: string;
}

export interface VaultSettings {
  autoLockMinutes: number;
  clipboardClearSeconds: number;
  blurSensitiveOnBlur: boolean;
}

export interface VaultPayload {
  version: typeof VAULT_FORMAT_VERSION;
  entries: VaultEntry[];
  settings: VaultSettings;
}

export interface DecodedShamirShare {
  format: typeof SHARE_PREFIX;
  vaultId: string;
  vaultName: string;
  recoveryVersion: number;
  threshold: number;
  totalShares: number;
  index: number;
  data: string; // base64
}

export interface GeneratedShareOutput {
  index: number;
  totalShares: number;
  threshold: number;
  vaultId: string;
  vaultName: string;
  recoveryVersion: number;
  shareString: string;
  qrDataUrl?: string;
}

export interface PasswordHealthIssue {
  entryId: string;
  entryTitle: string;
  type: 'weak' | 'reused' | 'no2fa';
  severity: 'high' | 'medium' | 'low';
  message: string;
}

export interface PasswordHealthReport {
  score: number; // 0-100
  totalPasswords: number;
  weakCount: number;
  reusedCount: number;
  no2faCount: number;
  issues: PasswordHealthIssue[];
}

export interface RemovableDriveInfo {
  letter: string;
  label: string;
  rootPath: string;
  freeBytes?: number;
}
