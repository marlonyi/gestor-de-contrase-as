import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { backupFileName, copyVaultToFolder } from '../electron/backup';
import { generateKeyfileBytes } from '../src/core/crypto';
import { generateTotpCode } from '../src/core/totp';
import type { KdfParams, VaultEntry } from '../src/core/types';
import { createVault, encryptVaultPayload, setupDuressVault } from '../src/core/vault';
import { openVault, parseVaultFile } from '../src/web/openVault';
import { totpCode } from '../src/web/totp';

const TEST_KDF: KdfParams = { algorithm: 'argon2id', m: 1024, t: 1, p: 1, dkLen: 32 };
const PASSWORD = 'Contraseña-Maestra#2026';

const entry = (title: string): VaultEntry => ({
  id: title,
  category: 'login',
  title,
  password: 'secreta-ñ',
  tags: [],
  favorite: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

function makeVault(keyfileBytes?: Buffer) {
  const session = createVault({
    vaultName: 'Prueba',
    masterPassword: PASSWORD,
    keyfileBytes,
    kdfParams: TEST_KDF,
  });
  session.payload.entries = [entry('GitHub')];
  const file = encryptVaultPayload(
    session.vaultFile.header,
    session.dek,
    session.payload,
    session.vaultFile,
    session.activeSlotIndex
  );
  return { session, file };
}

const asSaved = (file: unknown) => parseVaultFile(JSON.stringify(file, null, 2));

describe('Página de consulta', () => {
  it('abre una bóveda creada por la app de escritorio', async () => {
    const { file } = makeVault();
    const payload = await openVault(asSaved(file), PASSWORD);
    expect(payload.entries[0]).toMatchObject({ title: 'GitHub', password: 'secreta-ñ' });
  });

  it('rechaza una contraseña incorrecta', async () => {
    const { file } = makeVault();
    await expect(openVault(asSaved(file), 'otra-contraseña')).rejects.toThrow('Contraseña incorrecta');
  });

  it('exige el archivo llave correcto', async () => {
    const keyfile = generateKeyfileBytes();
    const { file } = makeVault(keyfile);
    await expect(openVault(asSaved(file), PASSWORD)).rejects.toThrow('archivo llave');
    await expect(
      openVault(asSaved(file), PASSWORD, new Uint8Array(generateKeyfileBytes()))
    ).rejects.toThrow('incorrectos');
    const payload = await openVault(asSaved(file), PASSWORD, new Uint8Array(keyfile));
    expect(payload.entries).toHaveLength(1);
  });

  it('la contraseña señuelo muestra solo la bóveda señuelo', async () => {
    const { session, file } = makeVault();
    const { updatedVaultFile } = setupDuressVault(
      file,
      session.dek,
      session.payload,
      session.activeSlotIndex,
      'Contraseña-Señuelo#1',
      null,
      [entry('Falsa')]
    );
    const decoy = await openVault(asSaved(updatedVaultFile), 'Contraseña-Señuelo#1');
    expect(decoy.entries.map((e) => e.title)).toEqual(['Falsa']);
    const real = await openVault(asSaved(updatedVaultFile), PASSWORD);
    expect(real.entries.map((e) => e.title)).toEqual(['GitHub']);
  });

  it('genera los mismos códigos 2FA que la app', async () => {
    const secret = 'JBSWY3DPEHPK3PXP';
    for (const time of [0, 59_000, 1_700_000_000_000]) {
      expect((await totpCode(secret, time)).code).toBe(generateTotpCode(secret, time).code);
    }
  });
});

describe('Copia automática', () => {
  const dirs: string[] = [];
  const tempDir = async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'aegis-backup-'));
    dirs.push(dir);
    return dir;
  };
  afterAll(() => Promise.all(dirs.map((d) => fs.rm(d, { recursive: true, force: true }))));

  it('copia la bóveda cifrada y la sobrescribe al actualizar', async () => {
    const folder = await tempDir();
    const { file } = makeVault();
    const target = await copyVaultToFolder(file, '/x/mi-caja.aegis', folder);
    await copyVaultToFolder(file, '/x/mi-caja.aegis', folder);

    expect(path.basename(target)).toBe(backupFileName('/x/mi-caja.aegis', file.header.vaultId));
    expect(await fs.readdir(folder)).toEqual([path.basename(target)]);
    const raw = await fs.readFile(target, 'utf8');
    expect(raw).not.toContain('secreta');
    expect((await openVault(parseVaultFile(raw), PASSWORD)).entries).toHaveLength(1);
  });

  it('falla si la carpeta no existe, sin crearla', async () => {
    const missing = path.join(await tempDir(), 'usb-desconectada');
    const { file } = makeVault();
    await expect(copyVaultToFolder(file, '/x/mi-caja.aegis', missing)).rejects.toThrow('No se encuentra');
    await expect(fs.stat(missing)).rejects.toThrow();
  });
});
