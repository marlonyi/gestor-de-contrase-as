/**
 * Datos autenticados (AAD) del formato `.aegis`. Sin dependencias de Node para que
 * la app de escritorio y la página de consulta usen exactamente las mismas reglas.
 */
import type { VaultHeader } from './types';

type CoreHeader = Pick<
  VaultHeader,
  'magic' | 'version' | 'vaultId' | 'kdfSalt' | 'kdfParams' | 'requiresKeyfile'
>;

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

function coreFields(header: CoreHeader) {
  return {
    magic: header.magic,
    version: header.version,
    vaultId: header.vaultId,
    kdfSalt: header.kdfSalt,
    kdfParams: header.kdfParams,
    requiresKeyfile: header.requiresKeyfile,
  };
}

export function primaryWrapAadText(header: CoreHeader): string {
  return canonicalJson({ scope: 'PRIMARY_DEK_WRAP', ...coreFields(header) });
}

export function slotAadText(header: CoreHeader): string {
  return canonicalJson({ scope: 'VAULT_SLOT_V1', ...coreFields(header) });
}

export function payloadAadText(header: VaultHeader): string {
  return canonicalJson({ scope: 'VAULT_PAYLOAD', header });
}
