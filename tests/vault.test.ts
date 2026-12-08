import { describe, expect, it } from 'vitest';
import { generateKeyfileBytes, zeroize } from '../src/core/crypto';
import { auditVaultHealth, calculateEntropyBits, generatePassphrase, generatePassword } from '../src/core/passwordTools';
import type { KdfParams, VaultEntry } from '../src/core/types';
import {
  changeMasterCredentials,
  createVault,
  encryptVaultPayload,
  recoverVaultWithShares,
  setupDuressVault,
  setupRecoveryShares,
  unlockVault,
  verifyActivePassword,
  verifyRecoverySharesDryRun,
} from '../src/core/vault';

const TEST_KDF: KdfParams = {
  algorithm: 'argon2id',
  m: 1024,
  t: 1,
  p: 1,
  dkLen: 32,
};

describe('AegisVault End-to-End Lifecycle', () => {
  it('creates a hybrid (Password + USB Keyfile) vault, persists entries, and enforces both factors', () => {
    const keyfile = generateKeyfileBytes();
    const session = createVault({
      vaultName: 'Bóveda Principal',
      masterPassword: 'MasterPassword#2026',
      keyfileBytes: keyfile,
      keyfileHint: 'USB Kingston Negra',
      kdfParams: TEST_KDF,
    });

    const entry: VaultEntry = {
      id: 'e-1',
      category: 'login',
      title: 'GitHub',
      username: 'dev@example.com',
      password: generatePassword({ length: 24, uppercase: true, lowercase: true, numbers: true, symbols: true }),
      url: 'https://github.com',
      tags: ['dev'],
      favorite: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    session.payload.entries.push(entry);

    const saved = encryptVaultPayload(session.vaultFile.header, session.dek, session.payload);
    zeroize(session.dek);

    // Missing keyfile -> rejected
    expect(() => unlockVault(saved, 'MasterPassword#2026', null)).toThrow(/Keyfile/i);

    // Wrong keyfile -> rejected
    expect(() => unlockVault(saved, 'MasterPassword#2026', generateKeyfileBytes())).toThrow();

    // Wrong password -> rejected
    expect(() => unlockVault(saved, 'WrongPassword#2026', keyfile)).toThrow();

    // Tampered header (trying to disable requiresKeyfile) -> rejected by AAD
    const tampered = structuredClone(saved);
    tampered.header.requiresKeyfile = false;
    expect(() => unlockVault(tampered, 'MasterPassword#2026', keyfile)).toThrow();

    // Correct password + correct keyfile -> unlocked!
    const reopened = unlockVault(saved, 'MasterPassword#2026', keyfile);
    expect(reopened.payload.entries).toHaveLength(1);
    expect(reopened.payload.entries[0].password).toBe(entry.password);

    // Master password re-verification for protected permanent deletion
    expect(
      verifyActivePassword(reopened.vaultFile, reopened.activeSlotIndex, 'MasterPassword#2026', keyfile)
    ).toBe(true);
    expect(() =>
      verifyActivePassword(reopened.vaultFile, reopened.activeSlotIndex, 'WrongPassword', keyfile)
    ).toThrow(/incorrecta/i);

    zeroize(reopened.dek);
  });

  it('supports Shamir 2-of-3 recovery, dry-run verification, credential reset, and share revocation', () => {
    const oldKeyfile = generateKeyfileBytes();
    const session = createVault({
      vaultName: 'Bóveda Shamir',
      masterPassword: 'OldPassword!2026',
      keyfileBytes: oldKeyfile,
      kdfParams: TEST_KDF,
    });

    session.payload.entries.push({
      id: 'secret-1',
      category: 'note',
      title: 'Seed Phrase',
      notes: 'alpha beta gamma delta',
      tags: ['crypto'],
      favorite: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Setup 2-of-3 Shamir shares (v1)
    const { updatedVaultFile: vaultWithV1, shares: sharesV1 } = setupRecoveryShares(
      session.vaultFile,
      session.dek,
      session.payload,
      3,
      2
    );
    expect(sharesV1).toHaveLength(3);

    // Dry-run succeeds with shares #1 and #3
    expect(verifyRecoverySharesDryRun(vaultWithV1, [sharesV1[0].shareString, sharesV1[2].shareString])).toBe(true);

    // Dry-run fails with only 1 share
    expect(() => verifyRecoverySharesDryRun(vaultWithV1, [sharesV1[0].shareString])).toThrow(/al menos 2/i);

    // Rotate shares to v2 -> v1 shares must be immediately revoked!
    const { updatedVaultFile: vaultWithV2, shares: sharesV2 } = setupRecoveryShares(
      vaultWithV1,
      session.dek,
      session.payload,
      5,
      3
    );
    zeroize(session.dek);

    expect(() =>
      verifyRecoverySharesDryRun(vaultWithV2, [sharesV1[0].shareString, sharesV1[1].shareString])
    ).toThrow(/revocada/i);

    // Simulate total loss of Master Password AND USB Keyfile -> recover with 3 of 5 v2 shares!
    const newKeyfile = generateKeyfileBytes();
    const recovered = recoverVaultWithShares(
      vaultWithV2,
      [sharesV2[1].shareString, sharesV2[3].shareString, sharesV2[4].shareString],
      'BrandNewMaster#2027',
      newKeyfile,
      'Nueva USB Azul'
    );

    expect(recovered.payload.entries[0].notes).toBe('alpha beta gamma delta');

    // Verify new credentials unlock the recovered vault and old ones fail
    expect(() => unlockVault(recovered.vaultFile, 'OldPassword!2026', oldKeyfile)).toThrow();
    const unlockedNew = unlockVault(recovered.vaultFile, 'BrandNewMaster#2027', newKeyfile);
    expect(unlockedNew.payload.entries[0].title).toBe('Seed Phrase');

    // Changing master credentials keeps v2 Shamir shares working
    const changed = changeMasterCredentials(
      unlockedNew.vaultFile,
      unlockedNew.dek,
      unlockedNew.payload,
      'AnotherMaster#2028',
      null
    );
    expect(
      verifyRecoverySharesDryRun(changed, [
        sharesV2[0].shareString,
        sharesV2[2].shareString,
        sharesV2[4].shareString,
      ])
    ).toBe(true);

    zeroize(recovered.dek, unlockedNew.dek);
  });

  it('generates strong passwords/passphrases and audits vault health offline', () => {
    const pwd = generatePassword({
      length: 20,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
    });
    expect(pwd.length).toBe(20);
    expect(calculateEntropyBits(pwd)).toBeGreaterThanOrEqual(100);

    const phrase = generatePassphrase(5, '-');
    expect(phrase.split('-')).toHaveLength(5);

    const report = auditVaultHealth([
      {
        id: '1',
        category: 'login',
        title: 'Cuenta A',
        password: '123456',
        tags: [],
        favorite: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: '2',
        category: 'login',
        title: 'Cuenta B',
        password: '123456',
        tags: [],
        favorite: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]);
    expect(report.weakCount).toBe(2);
    expect(report.reusedCount).toBe(2);
    expect(report.score).toBeLessThan(50);
  });

  it('supports Plausible Deniability Duress Vault with 2 equal-size indistinguishable slots', () => {
    const keyfile = generateKeyfileBytes();
    const realSession = createVault({
      vaultName: 'Mi Bóveda',
      masterPassword: 'RealMasterPassword!2026',
      keyfileBytes: keyfile,
      kdfParams: TEST_KDF,
    });

    // Both slots exist from creation and have identical ciphertext length
    expect(realSession.vaultFile.slots).toHaveLength(2);
    expect(realSession.vaultFile.slots![0].ciphertext.length).toBe(
      realSession.vaultFile.slots![1].ciphertext.length
    );
    // Header has no flag leaking existence of a duress vault
    expect('duress' in realSession.vaultFile.header).toBe(false);

    realSession.payload.entries.push({
      id: 'real-1',
      category: 'login',
      title: 'Cuenta Bancaria Real',
      password: 'SuperSecretRealPassword!',
      tags: [],
      favorite: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    // Reject using the exact same password as duress
    expect(() =>
      setupDuressVault(
        realSession.vaultFile,
        realSession.dek,
        realSession.payload,
        realSession.activeSlotIndex,
        'RealMasterPassword!2026',
        keyfile
      )
    ).toThrow(/diferente/i);

    // Configure Duress Vault with credible decoy entry
    const { updatedVaultFile } = setupDuressVault(
      realSession.vaultFile,
      realSession.dek,
      realSession.payload,
      realSession.activeSlotIndex,
      'DecoyPassword!2026',
      keyfile,
      [
        {
          id: 'decoy-1',
          category: 'login',
          title: 'Correo Secundario',
          username: 'correo.basura@example.com',
          password: 'DecoyEntryPassword123',
          tags: [],
          favorite: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]
    );
    zeroize(realSession.dek);

    // Still identical ciphertext sizes!
    expect(updatedVaultFile.slots![0].ciphertext.length).toBe(
      updatedVaultFile.slots![1].ciphertext.length
    );

    // Unlocking with Duress Password opens ONLY decoy vault
    const decoySession = unlockVault(updatedVaultFile, 'DecoyPassword!2026', keyfile);
    expect(decoySession.payload.entries).toHaveLength(1);
    expect(decoySession.payload.entries[0].title).toBe('Correo Secundario');

    // Modifying decoy vault must NOT corrupt real vault!
    decoySession.payload.entries.push({
      id: 'decoy-2',
      category: 'note',
      title: 'Lista de compras',
      notes: 'Pan, leche',
      tags: [],
      favorite: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    const afterDecoyEdit = encryptVaultPayload(
      decoySession.vaultFile.header,
      decoySession.dek,
      decoySession.payload,
      decoySession.vaultFile,
      decoySession.activeSlotIndex
    );
    zeroize(decoySession.dek);

    // Real password still unlocks real vault intact!
    const realReopened = unlockVault(afterDecoyEdit, 'RealMasterPassword!2026', keyfile);
    expect(realReopened.payload.entries).toHaveLength(1);
    expect(realReopened.payload.entries[0].title).toBe('Cuenta Bancaria Real');
    zeroize(realReopened.dek);
  });
});
