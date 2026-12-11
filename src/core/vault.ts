import crypto from 'node:crypto';
import {
  AUTH_TAG_LENGTH_BYTES,
  DEFAULT_KDF_PARAMS,
  IV_LENGTH_BYTES,
  KEY_LENGTH_BYTES,
  SALT_LENGTH_BYTES,
  buildPayloadAAD,
  buildPrimaryWrapAAD,
  buildRecoveryWrapAAD,
  buildSlotAAD,
  combinePasswordAndKeyfile,
  decryptAESGCM,
  deriveKEK,
  encryptAESGCM,
  randomBytes,
  unwrapKey,
  wrapKey,
  zeroize,
} from './crypto';
import { combineShares, decodeShareString, encodeShareString, splitSecret } from './shamir';
import {
  SHARE_PREFIX,
  VAULT_FORMAT_VERSION,
  VAULT_MAGIC,
  type DecodedShamirShare,
  type GeneratedShareOutput,
  type KdfParams,
  type VaultEntry,
  type VaultFile,
  type VaultHeader,
  type VaultPayload,
  type VaultSettings,
  type VaultSlot,
} from './types';

export const DEFAULT_VAULT_SETTINGS: VaultSettings = {
  autoLockMinutes: 5,
  clipboardClearSeconds: 15,
  blurSensitiveOnBlur: true,
};

/**
 * Uniform slot padding bucket (64 KiB) so both real and decoy/noise slots
 * have identical ciphertext sizes on disk (Plausible Deniability).
 */
export const SLOT_BUCKET_BYTES = 65536;

export interface CreateVaultOptions {
  vaultName: string;
  masterPassword: string;
  keyfileBytes?: Uint8Array | Buffer | null;
  keyfileHint?: string;
  kdfParams?: KdfParams;
}

export interface UnlockedVaultSession {
  vaultFile: VaultFile;
  dek: Buffer;
  payload: VaultPayload;
  activeSlotIndex: 0 | 1;
}

function padPayloadToBucket(payload: VaultPayload, minBucketSize = SLOT_BUCKET_BYTES): Buffer {
  const jsonBuf = Buffer.from(JSON.stringify(payload), 'utf8');
  const needed = 4 + jsonBuf.length;
  const targetSize = Math.max(
    minBucketSize,
    Math.ceil(needed / SLOT_BUCKET_BYTES) * SLOT_BUCKET_BYTES
  );
  const padded = Buffer.alloc(targetSize);
  padded.writeUInt32BE(jsonBuf.length, 0);
  jsonBuf.copy(padded, 4);
  if (needed < targetSize) {
    crypto.randomFillSync(padded, needed, targetSize - needed);
  }
  zeroize(jsonBuf);
  return padded;
}

function unpadPayload(padded: Buffer): VaultPayload {
  if (padded.length < 4) {
    throw new Error('Ranura cifrada corrupta.');
  }
  const jsonLen = padded.readUInt32BE(0);
  if (jsonLen === 0 || 4 + jsonLen > padded.length) {
    throw new Error('Longitud de contenido inválida en la ranura.');
  }
  const jsonStr = padded.subarray(4, 4 + jsonLen).toString('utf8');
  return JSON.parse(jsonStr) as VaultPayload;
}

function createNoiseSlot(ciphertextByteLen: number): VaultSlot {
  return {
    wrappedDek: {
      iv: randomBytes(IV_LENGTH_BYTES).toString('base64'),
      ciphertext: randomBytes(KEY_LENGTH_BYTES).toString('base64'),
      authTag: randomBytes(AUTH_TAG_LENGTH_BYTES).toString('base64'),
    },
    iv: randomBytes(IV_LENGTH_BYTES).toString('base64'),
    ciphertext: randomBytes(ciphertextByteLen).toString('base64'),
    authTag: randomBytes(AUTH_TAG_LENGTH_BYTES).toString('base64'),
  };
}

function encryptSlot(
  header: VaultHeader,
  wrappedDek: VaultSlot['wrappedDek'],
  dek: Buffer,
  payload: VaultPayload,
  minBucketSize = SLOT_BUCKET_BYTES
): VaultSlot {
  const padded = padPayloadToBucket(payload, minBucketSize);
  try {
    const { iv, ciphertext, authTag } = encryptAESGCM(dek, padded, buildSlotAAD(header));
    return {
      wrappedDek,
      iv: iv.toString('base64'),
      ciphertext: ciphertext.toString('base64'),
      authTag: authTag.toString('base64'),
    };
  } finally {
    zeroize(padded);
  }
}

function decryptSlotPayload(header: VaultHeader, slot: VaultSlot, dek: Buffer): VaultPayload {
  let padded: Buffer | null = null;
  try {
    padded = decryptAESGCM(
      dek,
      Buffer.from(slot.iv, 'base64'),
      Buffer.from(slot.ciphertext, 'base64'),
      Buffer.from(slot.authTag, 'base64'),
      buildSlotAAD(header)
    );
    return unpadPayload(padded);
  } catch {
    throw new Error('Error de integridad: el contenido de la bóveda fue alterado o está corrupto.');
  } finally {
    zeroize(padded);
  }
}

/**
 * Creates a brand-new encrypted `.aegis` vault with 2 indistinguishable slots
 * (1 real slot + 1 cryptographic noise slot of identical size for Plausible Deniability).
 */
export function createVault(options: CreateVaultOptions): UnlockedVaultSession {
  if (!options.masterPassword || options.masterPassword.length < 8) {
    throw new Error('La contraseña maestra debe tener al menos 8 caracteres.');
  }

  const now = new Date().toISOString();
  const vaultId = crypto.randomUUID();
  const kdfParams = options.kdfParams ?? DEFAULT_KDF_PARAMS;
  const kdfSalt = randomBytes(SALT_LENGTH_BYTES);
  const requiresKeyfile = Boolean(options.keyfileBytes && options.keyfileBytes.length > 0);
  const dek = randomBytes(KEY_LENGTH_BYTES);

  const ikm = combinePasswordAndKeyfile(options.masterPassword, options.keyfileBytes);
  let kek: Buffer | null = null;

  try {
    kek = deriveKEK(ikm, kdfSalt, kdfParams);

    const baseHeader = {
      magic: VAULT_MAGIC,
      version: VAULT_FORMAT_VERSION,
      vaultId,
      kdfSalt: kdfSalt.toString('base64'),
      kdfParams,
      requiresKeyfile,
    };

    const wrappedDekPrimary = wrapKey(kek, dek, buildPrimaryWrapAAD(baseHeader));

    const header: VaultHeader = {
      ...baseHeader,
      vaultName: options.vaultName.trim() || 'Mi Bóveda Aegis',
      createdAt: now,
      updatedAt: now,
      keyfileHint: requiresKeyfile ? options.keyfileHint?.trim() || undefined : undefined,
      wrappedDekPrimary,
    };

    const payload: VaultPayload = {
      version: VAULT_FORMAT_VERSION,
      entries: [],
      settings: { ...DEFAULT_VAULT_SETTINGS },
    };

    const realSlot = encryptSlot(header, wrappedDekPrimary, dek, payload);
    const noiseSlot = createNoiseSlot(Buffer.from(realSlot.ciphertext, 'base64').length);

    // Randomize slot order on creation so real vs decoy position is never predictable
    const activeSlotIndex: 0 | 1 = crypto.randomInt(0, 2) as 0 | 1;
    const slots: [VaultSlot, VaultSlot] =
      activeSlotIndex === 0 ? [realSlot, noiseSlot] : [noiseSlot, realSlot];

    const vaultFile: VaultFile = { header, slots };
    return { vaultFile, dek, payload, activeSlotIndex };
  } catch (err) {
    zeroize(dek);
    throw err;
  } finally {
    zeroize(ikm, kek);
  }
}

/**
 * Encrypts the active slot's payload while preserving the other slot completely untouched
 * (maintaining plausible deniability whether the other slot is random noise or a decoy vault).
 */
export function encryptVaultPayload(
  header: VaultHeader,
  dek: Buffer,
  payload: VaultPayload,
  existingVaultFile?: VaultFile,
  activeSlotIndex: 0 | 1 = 0
): VaultFile {
  const updatedHeader: VaultHeader = {
    ...header,
    updatedAt: new Date().toISOString(),
  };

  if (existingVaultFile?.slots) {
    const currentWrappedDek = existingVaultFile.slots[activeSlotIndex].wrappedDek;
    const otherIndex: 0 | 1 = activeSlotIndex === 0 ? 1 : 0;
    const otherSlot = existingVaultFile.slots[otherIndex];
    const otherSize = Buffer.from(otherSlot.ciphertext, 'base64').length;

    const updatedSlot = encryptSlot(
      updatedHeader,
      currentWrappedDek,
      dek,
      payload,
      Math.max(SLOT_BUCKET_BYTES, otherSize)
    );
    const slots: [VaultSlot, VaultSlot] =
      activeSlotIndex === 0 ? [updatedSlot, otherSlot] : [otherSlot, updatedSlot];

    return { header: updatedHeader, slots };
  }

  // Upgrade or create 2-slot container preserving header.wrappedDekPrimary
  const realSlot = encryptSlot(updatedHeader, updatedHeader.wrappedDekPrimary, dek, payload);
  const noiseSlot = createNoiseSlot(Buffer.from(realSlot.ciphertext, 'base64').length);
  const slots: [VaultSlot, VaultSlot] =
    activeSlotIndex === 0 ? [realSlot, noiseSlot] : [noiseSlot, realSlot];

  return { header: updatedHeader, slots };
}

/**
 * Unlocks an encrypted `.aegis` vault. Automatically checks both slots so either
 * the Real Master Password or the Duress (Decoy) Password opens its respective vault
 * seamlessly without revealing whether a hidden vault exists.
 */
export function unlockVault(
  vaultFile: VaultFile,
  masterPassword: string,
  keyfileBytes?: Uint8Array | Buffer | null
): UnlockedVaultSession {
  validateVaultStructure(vaultFile);

  if (vaultFile.header.requiresKeyfile && (!keyfileBytes || keyfileBytes.length === 0)) {
    throw new Error('Esta bóveda requiere su llave física (archivo keyfile en USB) para desbloquearse.');
  }

  const salt = Buffer.from(vaultFile.header.kdfSalt, 'base64');
  const ikm = combinePasswordAndKeyfile(
    masterPassword,
    vaultFile.header.requiresKeyfile ? keyfileBytes : null
  );
  let kek: Buffer | null = null;
  let dek: Buffer | null = null;

  try {
    kek = deriveKEK(ikm, salt, vaultFile.header.kdfParams);
    const wrapAAD = buildPrimaryWrapAAD(vaultFile.header);

    // 2-slot Plausible Deniability container
    if (vaultFile.slots && vaultFile.slots.length === 2) {
      for (const idx of [0, 1] as const) {
        const slot = vaultFile.slots[idx];
        try {
          dek = unwrapKey(kek, slot.wrappedDek, wrapAAD);
          const payload = decryptSlotPayload(vaultFile.header, slot, dek);
          return { vaultFile, dek, payload, activeSlotIndex: idx };
        } catch {
          zeroize(dek);
          dek = null;
        }
      }
      throw new Error(
        vaultFile.header.requiresKeyfile
          ? 'Contraseña maestra o llave USB incorrecta (o archivo alterado).'
          : 'Contraseña maestra incorrecta (o archivo alterado).'
      );
    }

    // Legacy single-payload v1 fallback
    try {
      dek = unwrapKey(kek, vaultFile.header.wrappedDekPrimary, wrapAAD);
    } catch {
      throw new Error(
        vaultFile.header.requiresKeyfile
          ? 'Contraseña maestra o llave USB incorrecta (o archivo alterado).'
          : 'Contraseña maestra incorrecta (o archivo alterado).'
      );
    }

    const payload = decryptLegacyVaultPayload(vaultFile, dek);
    return { vaultFile, dek, payload, activeSlotIndex: 0 };
  } catch (err) {
    zeroize(dek);
    throw err;
  } finally {
    zeroize(ikm, kek);
  }
}

function decryptLegacyVaultPayload(vaultFile: VaultFile, dek: Buffer): VaultPayload {
  if (!vaultFile.iv || !vaultFile.ciphertext || !vaultFile.authTag) {
    throw new Error('Archivo de bóveda incompleto.');
  }
  let plaintext: Buffer | null = null;
  try {
    plaintext = decryptAESGCM(
      dek,
      Buffer.from(vaultFile.iv, 'base64'),
      Buffer.from(vaultFile.ciphertext, 'base64'),
      Buffer.from(vaultFile.authTag, 'base64'),
      buildPayloadAAD(vaultFile.header)
    );
    return JSON.parse(plaintext.toString('utf8')) as VaultPayload;
  } catch {
    throw new Error('Error de integridad: el contenido de la bóveda fue alterado o está corrupto.');
  } finally {
    zeroize(plaintext);
  }
}

/**
 * Configures a Plausible-Deniability Duress (Decoy) Vault inside the second slot of the same
 * `.aegis` file, using an independent DEK and a separate Duress Password.
 * Both slots share the same padded ciphertext size and no flag is written to the header.
 */
export function setupDuressVault(
  vaultFile: VaultFile,
  activeDek: Buffer,
  activePayload: VaultPayload,
  activeSlotIndex: 0 | 1,
  duressPassword: string,
  keyfileBytes?: Uint8Array | Buffer | null,
  initialDecoyEntries?: VaultEntry[]
): { updatedVaultFile: VaultFile; activeSlotIndex: 0 | 1 } {
  if (!duressPassword || duressPassword.length < 8) {
    throw new Error('La contraseña señuelo debe tener al menos 8 caracteres.');
  }
  if (vaultFile.header.requiresKeyfile && (!keyfileBytes || keyfileBytes.length === 0)) {
    throw new Error('Adjunta tu llave USB actual para vincular la bóveda señuelo al mismo factor físico.');
  }

  const salt = Buffer.from(vaultFile.header.kdfSalt, 'base64');
  const ikm = combinePasswordAndKeyfile(
    duressPassword,
    vaultFile.header.requiresKeyfile ? keyfileBytes : null
  );
  let kekDecoy: Buffer | null = null;
  const dekDecoy = randomBytes(KEY_LENGTH_BYTES);

  try {
    kekDecoy = deriveKEK(ikm, salt, vaultFile.header.kdfParams);
    const wrapAAD = buildPrimaryWrapAAD(vaultFile.header);

    // Ensure the duress password is NOT identical to the current real password!
    const currentWrapped = vaultFile.slots
      ? vaultFile.slots[activeSlotIndex].wrappedDek
      : vaultFile.header.wrappedDekPrimary;
    let sameAsReal = false;
    try {
      const testDek = unwrapKey(kekDecoy, currentWrapped, wrapAAD);
      zeroize(testDek);
      sameAsReal = true;
    } catch {
      sameAsReal = false;
    }
    if (sameAsReal) {
      throw new Error('La contraseña señuelo debe ser diferente de tu contraseña maestra real.');
    }

    const wrappedDekDecoy = wrapKey(kekDecoy, dekDecoy, wrapAAD);
    const decoyPayload: VaultPayload = {
      version: VAULT_FORMAT_VERSION,
      entries: initialDecoyEntries ?? [],
      settings: { ...DEFAULT_VAULT_SETTINGS },
    };

    const updatedHeader: VaultHeader = {
      ...vaultFile.header,
      updatedAt: new Date().toISOString(),
    };

    const realSlot = encryptSlot(updatedHeader, currentWrapped, activeDek, activePayload);
    const targetSize = Math.max(
      SLOT_BUCKET_BYTES,
      Buffer.from(realSlot.ciphertext, 'base64').length
    );
    const decoySlot = encryptSlot(updatedHeader, wrappedDekDecoy, dekDecoy, decoyPayload, targetSize);

    // Shuffle slot order randomly
    const newActiveIndex: 0 | 1 = crypto.randomInt(0, 2) as 0 | 1;
    const slots: [VaultSlot, VaultSlot] =
      newActiveIndex === 0 ? [realSlot, decoySlot] : [decoySlot, realSlot];

    return {
      updatedVaultFile: { header: updatedHeader, slots },
      activeSlotIndex: newActiveIndex,
    };
  } finally {
    zeroize(ikm, kekDecoy, dekDecoy);
  }
}

/**
 * Re-wraps the active slot's DEK with a new Master Password and/or USB Keyfile.
 * Note: Changing salt resets the other slot to fresh random noise (if a duress vault existed,
 * the user can re-enable it afterward so KDF salt stays unified).
 */
export function changeMasterCredentials(
  vaultFile: VaultFile,
  dek: Buffer,
  payload: VaultPayload,
  newMasterPassword: string,
  newKeyfileBytes?: Uint8Array | Buffer | null,
  newKeyfileHint?: string
): VaultFile {
  if (!newMasterPassword || newMasterPassword.length < 8) {
    throw new Error('La nueva contraseña maestra debe tener al menos 8 caracteres.');
  }

  const newSalt = randomBytes(SALT_LENGTH_BYTES);
  const requiresKeyfile = Boolean(newKeyfileBytes && newKeyfileBytes.length > 0);
  const ikm = combinePasswordAndKeyfile(newMasterPassword, newKeyfileBytes);
  let kek: Buffer | null = null;

  try {
    kek = deriveKEK(ikm, newSalt, vaultFile.header.kdfParams);
    const updatedBase = {
      magic: vaultFile.header.magic,
      version: vaultFile.header.version,
      vaultId: vaultFile.header.vaultId,
      kdfSalt: newSalt.toString('base64'),
      kdfParams: vaultFile.header.kdfParams,
      requiresKeyfile,
    };

    const wrappedDekPrimary = wrapKey(kek, dek, buildPrimaryWrapAAD(updatedBase));

    const updatedHeader: VaultHeader = {
      ...vaultFile.header,
      ...updatedBase,
      keyfileHint: requiresKeyfile ? newKeyfileHint?.trim() || undefined : undefined,
      wrappedDekPrimary,
    };

    return encryptVaultPayload(updatedHeader, dek, payload);
  } finally {
    zeroize(ikm, kek);
  }
}

/**
 * Sets up or rotates Shamir's Secret Sharing recovery shares.
 */
export function setupRecoveryShares(
  vaultFile: VaultFile,
  dek: Buffer,
  payload: VaultPayload,
  totalShares: number,
  threshold: number,
  activeSlotIndex: 0 | 1 = 0
): { updatedVaultFile: VaultFile; shares: GeneratedShareOutput[] } {
  if (threshold < 2 || totalShares < threshold || totalShares > 10) {
    throw new Error('Configuración inválida: el mínimo debe ser al menos 2 y el total, entre ese mínimo y 10.');
  }

  const nextVersion = (vaultFile.header.recovery?.version ?? 0) + 1;
  const recoveryKey = randomBytes(KEY_LENGTH_BYTES);

  try {
    const recoveryAAD = buildRecoveryWrapAAD({
      vaultId: vaultFile.header.vaultId,
      recoveryVersion: nextVersion,
      threshold,
      totalShares,
    });

    const wrappedDekRecovery = wrapKey(recoveryKey, dek, recoveryAAD);

    const updatedHeader: VaultHeader = {
      ...vaultFile.header,
      recovery: {
        enabled: true,
        version: nextVersion,
        threshold,
        totalShares,
        createdAt: new Date().toISOString(),
        wrappedDekRecovery,
      },
    };

    const updatedVaultFile = encryptVaultPayload(
      updatedHeader,
      dek,
      payload,
      vaultFile,
      activeSlotIndex
    );
    const rawShares = splitSecret(recoveryKey, totalShares, threshold);

    const shares: GeneratedShareOutput[] = rawShares.map((raw) => {
      const shareObj: DecodedShamirShare = {
        format: SHARE_PREFIX,
        vaultId: updatedHeader.vaultId,
        vaultName: updatedHeader.vaultName,
        recoveryVersion: nextVersion,
        threshold,
        totalShares,
        index: raw.index,
        data: raw.data.toString('base64'),
      };
      const shareString = encodeShareString(shareObj);
      zeroize(raw.data);
      return {
        index: raw.index,
        totalShares,
        threshold,
        vaultId: updatedHeader.vaultId,
        vaultName: updatedHeader.vaultName,
        recoveryVersion: nextVersion,
        shareString,
      };
    });

    return { updatedVaultFile, shares };
  } finally {
    zeroize(recoveryKey);
  }
}

function unwrapDekWithShamirShares(vaultFile: VaultFile, shareStrings: string[]): Buffer {
  validateVaultStructure(vaultFile);

  const recovery = vaultFile.header.recovery;
  if (!recovery || !recovery.enabled) {
    throw new Error('Esta bóveda no tiene habilitada la recuperación con Shamir.');
  }

  const decodedShares = shareStrings.map((s) => decodeShareString(s));

  for (const share of decodedShares) {
    if (share.vaultId !== vaultFile.header.vaultId) {
      throw new Error(`El fragmento #${share.index} pertenece a otra bóveda diferente.`);
    }
    if (share.recoveryVersion !== recovery.version) {
      throw new Error(
        `El fragmento #${share.index} es de una versión revocada (v${share.recoveryVersion}, actual v${recovery.version}).`
      );
    }
  }

  if (decodedShares.length < recovery.threshold) {
    throw new Error(
      `Se requieren al menos ${recovery.threshold} fragmentos para recuperar esta bóveda (ingresaste ${decodedShares.length}).`
    );
  }

  const rawShares = decodedShares.slice(0, recovery.threshold).map((s) => ({
    index: s.index,
    data: Buffer.from(s.data, 'base64'),
  }));

  let recoveryKey: Buffer | null = null;
  try {
    recoveryKey = combineShares(rawShares);
    const recoveryAAD = buildRecoveryWrapAAD({
      vaultId: vaultFile.header.vaultId,
      recoveryVersion: recovery.version,
      threshold: recovery.threshold,
      totalShares: recovery.totalShares,
    });
    return unwrapKey(recoveryKey, recovery.wrappedDekRecovery, recoveryAAD);
  } catch {
    throw new Error('Los fragmentos proporcionados no reconstruyen una clave de recuperación válida.');
  } finally {
    zeroize(recoveryKey, ...rawShares.map((r) => r.data));
  }
}

function decryptVaultWithKnownDek(vaultFile: VaultFile, dek: Buffer): VaultPayload {
  if (vaultFile.slots && vaultFile.slots.length === 2) {
    for (const slot of vaultFile.slots) {
      try {
        return decryptSlotPayload(vaultFile.header, slot, dek);
      } catch {
        // Try other slot
      }
    }
    throw new Error('Error de integridad: la DEK no descifra ninguna ranura válida.');
  }
  return decryptLegacyVaultPayload(vaultFile, dek);
}

/**
 * Dry-run verification so the user can test their printed QR / `.share` files
 * without modifying the vault.
 */
export function verifyRecoverySharesDryRun(vaultFile: VaultFile, shareStrings: string[]): boolean {
  const dek = unwrapDekWithShamirShares(vaultFile, shareStrings);
  try {
    decryptVaultWithKnownDek(vaultFile, dek);
    return true;
  } finally {
    zeroize(dek);
  }
}

/**
 * Recovers full access to a vault using K Shamir shares and establishes a new Master Password
 * (and optional new USB Keyfile).
 */
export function recoverVaultWithShares(
  vaultFile: VaultFile,
  shareStrings: string[],
  newMasterPassword: string,
  newKeyfileBytes?: Uint8Array | Buffer | null,
  newKeyfileHint?: string
): UnlockedVaultSession {
  const dek = unwrapDekWithShamirShares(vaultFile, shareStrings);
  try {
    const payload = decryptVaultWithKnownDek(vaultFile, dek);
    const updatedVaultFile = changeMasterCredentials(
      vaultFile,
      dek,
      payload,
      newMasterPassword,
      newKeyfileBytes,
      newKeyfileHint
    );
    return { vaultFile: updatedVaultFile, dek, payload, activeSlotIndex: 0 };
  } catch (err) {
    zeroize(dek);
    throw err;
  }
}

export function validateVaultStructure(vaultFile: VaultFile): void {
  if (!vaultFile || typeof vaultFile !== 'object' || !vaultFile.header) {
    throw new Error('Archivo de bóveda inválido.');
  }
  if (vaultFile.header.magic !== VAULT_MAGIC) {
    throw new Error('El archivo no es una bóveda AegisVault válida.');
  }
  if (vaultFile.header.version !== VAULT_FORMAT_VERSION) {
    throw new Error(`Versión de bóveda no compatible: ${vaultFile.header.version}`);
  }
}

/**
 * Cryptographically re-verifies the user's Master Password (and USB Keyfile if required)
 * against the currently active vault slot before destructive actions like permanent deletion.
 */
export function verifyActivePassword(
  vaultFile: VaultFile,
  activeSlotIndex: 0 | 1,
  masterPassword: string,
  keyfileBytes?: Uint8Array | Buffer | null
): boolean {
  if (!masterPassword) {
    throw new Error('Debes ingresar tu contraseña maestra para confirmar.');
  }
  if (vaultFile.header.requiresKeyfile && (!keyfileBytes || keyfileBytes.length === 0)) {
    throw new Error('Adjunta tu archivo llave USB para confirmar el borrado definitivo.');
  }

  const salt = Buffer.from(vaultFile.header.kdfSalt, 'base64');
  const ikm = combinePasswordAndKeyfile(
    masterPassword,
    vaultFile.header.requiresKeyfile ? keyfileBytes : null
  );
  let kek: Buffer | null = null;
  let dek: Buffer | null = null;

  try {
    kek = deriveKEK(ikm, salt, vaultFile.header.kdfParams);
    const wrapAAD = buildPrimaryWrapAAD(vaultFile.header);
    const wrapped = vaultFile.slots
      ? vaultFile.slots[activeSlotIndex].wrappedDek
      : vaultFile.header.wrappedDekPrimary;
    dek = unwrapKey(kek, wrapped, wrapAAD);
    return true;
  } catch {
    throw new Error('Contraseña maestra incorrecta. Operación cancelada.');
  } finally {
    zeroize(ikm, kek, dek);
  }
}
