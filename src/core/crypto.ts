import crypto from 'node:crypto';
import { argon2id } from '@noble/hashes/argon2';
import type { KdfParams, VaultHeader, WrappedKey } from './types';

export const DEFAULT_KDF_PARAMS: KdfParams = {
  algorithm: 'argon2id',
  m: 65536, // 64 MiB
  t: 3,
  p: 1,
  dkLen: 32,
};

export const KEY_LENGTH_BYTES = 32;
export const IV_LENGTH_BYTES = 12;
export const SALT_LENGTH_BYTES = 32;
export const AUTH_TAG_LENGTH_BYTES = 16;

/**
 * Overwrites sensitive buffers in place with zeros.
 */
export function zeroize(...buffers: Array<Buffer | Uint8Array | null | undefined>): void {
  for (const buf of buffers) {
    if (buf && buf.length > 0) {
      buf.fill(0);
    }
  }
}

/**
 * Generates cryptographically secure random bytes.
 */
export function randomBytes(length: number): Buffer {
  return crypto.randomBytes(length);
}

/**
 * Combines the master password with an optional physical Keyfile using
 * domain-separated HMAC-SHA512(key = SHA-512(keyfile), msg = NFC(password)).
 */
export function combinePasswordAndKeyfile(
  password: string,
  keyfileBytes?: Uint8Array | Buffer | null
): Buffer {
  const normalizedPassword = Buffer.from(password.normalize('NFC'), 'utf8');

  if (!keyfileBytes || keyfileBytes.length === 0) {
    return normalizedPassword;
  }

  const keyfileHash = crypto.createHash('sha512').update(keyfileBytes).digest();
  try {
    const hmac = crypto
      .createHmac('sha512', keyfileHash)
      .update('AEGISVAULT_HYBRID_KEY_V1:')
      .update(normalizedPassword)
      .digest();
    return hmac;
  } finally {
    zeroize(keyfileHash, normalizedPassword);
  }
}

/**
 * Derives a 256-bit Key Encryption Key (KEK) via Argon2id.
 */
export function deriveKEK(
  ikm: Uint8Array | Buffer,
  salt: Uint8Array | Buffer,
  params: KdfParams = DEFAULT_KDF_PARAMS
): Buffer {
  if (params.algorithm !== 'argon2id') {
    throw new Error(`Unsupported KDF algorithm: ${params.algorithm}`);
  }
  const derived = argon2id(ikm, salt, {
    m: params.m,
    t: params.t,
    p: params.p,
    dkLen: params.dkLen,
  });
  return Buffer.from(derived);
}

/**
 * Encrypts plaintext with AES-256-GCM using a fresh 12-byte random IV and AAD.
 */
export function encryptAESGCM(
  key: Buffer,
  plaintext: Buffer,
  aad: Buffer
): { iv: Buffer; ciphertext: Buffer; authTag: Buffer } {
  if (key.length !== KEY_LENGTH_BYTES) {
    throw new Error(`Invalid AES-256 key length: expected ${KEY_LENGTH_BYTES}, got ${key.length}`);
  }
  const iv = crypto.randomBytes(IV_LENGTH_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });
  cipher.setAAD(aad);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return { iv, ciphertext, authTag };
}

/**
 * Decrypts AES-256-GCM ciphertext and verifies the authentication tag and AAD.
 */
export function decryptAESGCM(
  key: Buffer,
  iv: Buffer,
  ciphertext: Buffer,
  authTag: Buffer,
  aad: Buffer
): Buffer {
  if (key.length !== KEY_LENGTH_BYTES) {
    throw new Error(`Invalid AES-256 key length: expected ${KEY_LENGTH_BYTES}, got ${key.length}`);
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });
  decipher.setAAD(aad);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function wrapKey(wrappingKey: Buffer, targetKey: Buffer, aad: Buffer): WrappedKey {
  const { iv, ciphertext, authTag } = encryptAESGCM(wrappingKey, targetKey, aad);
  return {
    iv: iv.toString('base64'),
    ciphertext: ciphertext.toString('base64'),
    authTag: authTag.toString('base64'),
  };
}

export function unwrapKey(wrappingKey: Buffer, wrapped: WrappedKey, aad: Buffer): Buffer {
  return decryptAESGCM(
    wrappingKey,
    Buffer.from(wrapped.iv, 'base64'),
    Buffer.from(wrapped.ciphertext, 'base64'),
    Buffer.from(wrapped.authTag, 'base64'),
    aad
  );
}

/**
 * Deterministic canonical JSON serialization for AAD so any header tampering
 * invalidates the AES-256-GCM authentication tag.
 */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map((item) => canonicalJson(item)).join(',') + ']';
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return '{' + keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',') + '}';
}

export function buildPrimaryWrapAAD(header: Pick<VaultHeader, 'magic' | 'version' | 'vaultId' | 'kdfSalt' | 'kdfParams' | 'requiresKeyfile'>): Buffer {
  return Buffer.from(
    canonicalJson({
      scope: 'PRIMARY_DEK_WRAP',
      magic: header.magic,
      version: header.version,
      vaultId: header.vaultId,
      kdfSalt: header.kdfSalt,
      kdfParams: header.kdfParams,
      requiresKeyfile: header.requiresKeyfile,
    }),
    'utf8'
  );
}

export function buildRecoveryWrapAAD(params: {
  vaultId: string;
  recoveryVersion: number;
  threshold: number;
  totalShares: number;
}): Buffer {
  return Buffer.from(
    canonicalJson({
      scope: 'RECOVERY_DEK_WRAP',
      vaultId: params.vaultId,
      recoveryVersion: params.recoveryVersion,
      threshold: params.threshold,
      totalShares: params.totalShares,
    }),
    'utf8'
  );
}

export function buildPayloadAAD(header: VaultHeader): Buffer {
  return Buffer.from(
    canonicalJson({
      scope: 'VAULT_PAYLOAD',
      header,
    }),
    'utf8'
  );
}

/**
 * Slot AAD binds each Plausible-Deniability slot to the core immutable header
 * (preventing KDF downgrade or keyfile-bypass tampering) without leaking slot identity.
 */
export function buildSlotAAD(
  header: Pick<VaultHeader, 'magic' | 'version' | 'vaultId' | 'kdfSalt' | 'kdfParams' | 'requiresKeyfile'>
): Buffer {
  return Buffer.from(
    canonicalJson({
      scope: 'VAULT_SLOT_V1',
      magic: header.magic,
      version: header.version,
      vaultId: header.vaultId,
      kdfSalt: header.kdfSalt,
      kdfParams: header.kdfParams,
      requiresKeyfile: header.requiresKeyfile,
    }),
    'utf8'
  );
}

/**
 * Generates a high-entropy 64-byte physical Keyfile payload.
 */
export function generateKeyfileBytes(): Buffer {
  return crypto.randomBytes(64);
}
