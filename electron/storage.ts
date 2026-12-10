import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { generateKeyfileBytes } from '../src/core/crypto';
import type { RemovableDriveInfo, VaultFile } from '../src/core/types';
import { validateVaultStructure } from '../src/core/vault';

const execFileAsync = promisify(execFile);
const MAX_KEYFILE_BYTES = 50 * 1024 * 1024; // 50 MB safety cap

export async function readVaultFile(filePath: string): Promise<VaultFile> {
  const raw = await fs.readFile(filePath, 'utf8');
  const parsed = JSON.parse(raw) as VaultFile;
  validateVaultStructure(parsed);
  return parsed;
}

/**
 * Atomic write: writes to `.tmp`, fsyncs, backs up previous `.aegis` to `.bak`,
 * and renames `.tmp` into place so power loss cannot corrupt the vault.
 */
export async function writeVaultFileAtomic(filePath: string, vaultFile: VaultFile): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });

  const tmpPath = `${filePath}.tmp`;
  const bakPath = `${filePath}.bak`;
  const serialized = JSON.stringify(vaultFile, null, 2);

  const handle = await fs.open(tmpPath, 'w', 0o600);
  try {
    await handle.writeFile(serialized, 'utf8');
    await handle.sync();
  } finally {
    await handle.close();
  }

  // Keep encrypted rollback backup of the last known good state
  try {
    await fs.access(filePath);
    await fs.copyFile(filePath, bakPath);
  } catch {
    // First time creating this file — no previous backup needed
  }

  await fs.rename(tmpPath, filePath);
}

export async function readKeyfileBytes(filePath: string): Promise<Buffer> {
  const stat = await fs.stat(filePath);
  if (!stat.isFile()) {
    throw new Error('La ruta seleccionada no corresponde a un archivo válido.');
  }
  if (stat.size === 0) {
    throw new Error('El archivo Keyfile está vacío.');
  }
  if (stat.size > MAX_KEYFILE_BYTES) {
    throw new Error('El archivo Keyfile excede el límite máximo de 50 MB.');
  }
  return fs.readFile(filePath);
}

export async function createKeyfileAtPath(targetPath: string): Promise<Buffer> {
  const bytes = generateKeyfileBytes();
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  const handle = await fs.open(targetPath, 'w', 0o600);
  try {
    await handle.writeFile(bytes);
    await handle.sync();
  } finally {
    await handle.close();
  }
  return bytes;
}

/**
 * Detects mounted removable USB drives on Windows (DriveType = 2) using read-only CIM query.
 */
export async function listRemovableDrives(): Promise<RemovableDriveInfo[]> {
  if (process.platform !== 'win32') {
    return [];
  }

  try {
    const psCommand =
      'Get-CimInstance Win32_LogicalDisk -Filter "DriveType=2" | Select-Object DeviceID, VolumeName, FreeSpace | ConvertTo-Json -Compress';
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', psCommand],
      { timeout: 4000, windowsHide: true }
    );

    const trimmed = stdout.trim();
    if (!trimmed) return [];

    const parsed = JSON.parse(trimmed) as
      | { DeviceID: string; VolumeName?: string | null; FreeSpace?: number | null }
      | Array<{ DeviceID: string; VolumeName?: string | null; FreeSpace?: number | null }>;

    const items = Array.isArray(parsed) ? parsed : [parsed];
    return items
      .filter((d) => d && d.DeviceID)
      .map((d) => ({
        letter: d.DeviceID,
        label: d.VolumeName?.trim() || 'Unidad USB',
        rootPath: `${d.DeviceID}\\`,
        freeBytes: typeof d.FreeSpace === 'number' ? d.FreeSpace : undefined,
      }));
  } catch {
    return [];
  }
}

export interface BackupConfig {
  folder: string;
  filePath?: string;
  lastSuccessAt?: string;
  error?: string;
}

export interface LocalAppConfig {
  lastVaultPath?: string;
  /** Copia automática por bóveda, indexada por vaultId. */
  backups?: Record<string, BackupConfig>;
}

export async function loadAppConfig(userDataDir: string): Promise<LocalAppConfig> {
  const configPath = path.join(userDataDir, 'aegis-config.json');
  try {
    const raw = await fs.readFile(configPath, 'utf8');
    return JSON.parse(raw) as LocalAppConfig;
  } catch {
    return {};
  }
}

/** Combina con lo ya guardado para no borrar otros ajustes. */
export async function saveAppConfig(userDataDir: string, changes: LocalAppConfig): Promise<void> {
  const configPath = path.join(userDataDir, 'aegis-config.json');
  const merged = { ...(await loadAppConfig(userDataDir)), ...changes };
  await fs.mkdir(userDataDir, { recursive: true });
  await fs.writeFile(configPath, JSON.stringify(merged, null, 2), 'utf8');
}
