/** Copia automática de la bóveda cifrada a una carpeta (Google Drive, OneDrive, USB…). */
import fs from 'node:fs/promises';
import path from 'node:path';
import type { VaultFile } from '../src/core/types';

/** El identificador evita que dos bóvedas con el mismo nombre se pisen en la carpeta. */
export function backupFileName(vaultPath: string, vaultId: string): string {
  return `${path.parse(vaultPath).name}-${vaultId.slice(0, 8)}.aegis`;
}

export function isSameFolder(a: string, b: string): boolean {
  const normalize = (p: string) => {
    const resolved = path.resolve(p);
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
  };
  return normalize(a) === normalize(b);
}

/**
 * Escribe la copia sin crear la carpeta: si la USB no está conectada o Drive no está
 * abierto, debe fallar en vez de guardar la copia en otro sitio sin avisar.
 */
export async function copyVaultToFolder(
  vaultFile: VaultFile,
  vaultPath: string,
  folder: string
): Promise<string> {
  const stat = await fs.stat(folder).catch(() => null);
  if (!stat?.isDirectory()) {
    throw new Error('No se encuentra la carpeta. Conecta la memoria o abre OneDrive.');
  }

  const target = path.join(folder, backupFileName(vaultPath, vaultFile.header.vaultId));
  const tmp = `${target}.tmp`;
  try {
    await fs.writeFile(tmp, JSON.stringify(vaultFile, null, 2), { encoding: 'utf8', mode: 0o600 });
    await fs.rename(tmp, target);
  } catch (error) {
    await fs.rm(tmp, { force: true }).catch(() => {});
    throw new Error(`No se pudo escribir la copia: ${(error as Error).message}`);
  }
  return target;
}
