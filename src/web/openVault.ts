/**
 * Descifra un archivo `.aegis` dentro del navegador. Solo lectura.
 * Mismo formato que `src/core/vault.ts`, con WebCrypto en lugar de Node.
 */
import { argon2id } from '@noble/hashes/argon2';
import { payloadAadText, primaryWrapAadText, slotAadText } from '../core/aad';
import { VAULT_FORMAT_VERSION, VAULT_MAGIC, type VaultFile, type VaultPayload, type WrappedKey } from '../core/types';

const encoder = new TextEncoder();

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function parseVaultFile(text: string): VaultFile {
  let parsed: VaultFile;
  try {
    parsed = JSON.parse(text) as VaultFile;
  } catch {
    throw new Error('Ese archivo no es una caja fuerte AegisVault.');
  }
  if (parsed?.header?.magic !== VAULT_MAGIC) {
    throw new Error('Ese archivo no es una caja fuerte AegisVault.');
  }
  if (parsed.header.version !== VAULT_FORMAT_VERSION) {
    throw new Error('Esta copia usa una versión que la página no reconoce.');
  }
  return parsed;
}

/** HMAC-SHA512(SHA-512(keyfile), prefijo + contraseña), igual que en el escritorio. */
async function combinePasswordAndKeyfile(
  password: string,
  keyfile: Uint8Array<ArrayBuffer> | null
): Promise<Uint8Array> {
  const passwordBytes = encoder.encode(password.normalize('NFC'));
  if (!keyfile || keyfile.length === 0) return passwordBytes;

  const keyfileHash = await crypto.subtle.digest('SHA-512', keyfile);
  const hmacKey = await crypto.subtle.importKey(
    'raw',
    keyfileHash,
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign']
  );
  const prefix = encoder.encode('AEGISVAULT_HYBRID_KEY_V1:');
  const message = new Uint8Array(prefix.length + passwordBytes.length);
  message.set(prefix);
  message.set(passwordBytes, prefix.length);
  return new Uint8Array(await crypto.subtle.sign('HMAC', hmacKey, message));
}

async function decrypt(
  keyBytes: Uint8Array<ArrayBuffer>,
  box: WrappedKey,
  aad: string
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['decrypt']);
  const ciphertext = fromBase64(box.ciphertext);
  const authTag = fromBase64(box.authTag);
  // WebCrypto espera la etiqueta pegada al final del texto cifrado
  const sealed = new Uint8Array(ciphertext.length + authTag.length);
  sealed.set(ciphertext);
  sealed.set(authTag, ciphertext.length);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(box.iv), additionalData: encoder.encode(aad), tagLength: 128 },
    key,
    sealed
  );
  return new Uint8Array(plain);
}

export async function openVault(
  vault: VaultFile,
  password: string,
  keyfile: Uint8Array<ArrayBuffer> | null = null
): Promise<VaultPayload> {
  const { header } = vault;
  if (header.requiresKeyfile && !keyfile?.length) {
    throw new Error('Esta caja fuerte también necesita su archivo llave.');
  }

  const ikm = await combinePasswordAndKeyfile(password, header.requiresKeyfile ? keyfile : null);
  const { m, t, p, dkLen } = header.kdfParams;
  const kek = new Uint8Array(argon2id(ikm, fromBase64(header.kdfSalt), { m, t, p, dkLen }));
  ikm.fill(0);

  const wrongCredentials = header.requiresKeyfile
    ? 'Contraseña o archivo llave incorrectos.'
    : 'Contraseña incorrecta.';

  try {
    // Dos ranuras: la contraseña abre la suya (real o señuelo)
    if (vault.slots?.length === 2) {
      for (const slot of vault.slots) {
        let dek: Uint8Array<ArrayBuffer> | null = null;
        try {
          dek = await decrypt(kek, slot.wrappedDek, primaryWrapAadText(header));
          const padded = await decrypt(dek, slot, slotAadText(header));
          const length = new DataView(padded.buffer).getUint32(0);
          const json = new TextDecoder().decode(padded.subarray(4, 4 + length));
          padded.fill(0);
          return JSON.parse(json) as VaultPayload;
        } catch {
          // Probar la otra ranura
        } finally {
          dek?.fill(0);
        }
      }
      throw new Error(wrongCredentials);
    }

    // Formato antiguo de una sola ranura
    try {
      const dek = await decrypt(kek, header.wrappedDekPrimary, primaryWrapAadText(header));
      const plain = await decrypt(
        dek,
        { iv: vault.iv!, ciphertext: vault.ciphertext!, authTag: vault.authTag! },
        payloadAadText(header)
      );
      dek.fill(0);
      return JSON.parse(new TextDecoder().decode(plain)) as VaultPayload;
    } catch {
      throw new Error(wrongCredentials);
    }
  } finally {
    kek.fill(0);
  }
}
