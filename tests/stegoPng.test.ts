import { describe, expect, it } from 'vitest';
import { embedVaultInPng, extractVaultFromPng, generateCarrierPng } from '../src/core/stegoPng';
import type { KdfParams } from '../src/core/types';
import { createVault, unlockVault } from '../src/core/vault';
import { zeroize, randomBytes } from '../src/core/crypto';

const TEST_KDF: KdfParams = {
  algorithm: 'argon2id',
  m: 1024,
  t: 1,
  p: 1,
  dkLen: 32,
};

describe('Cryptographic PNG Steganography (LSB)', () => {
  it('embeds an encrypted .aegis vault into a PNG and extracts it bit-for-bit intact', () => {
    const session = createVault({
      vaultName: 'Stego Test',
      masterPassword: 'StegoPassword#2026',
      kdfParams: TEST_KDF,
    });
    const vaultBytes = Buffer.from(JSON.stringify(session.vaultFile), 'utf8');
    zeroize(session.dek);

    const carrier = generateCarrierPng(800, 600);
    const stegoPng = embedVaultInPng(carrier, vaultBytes);

    // Must remain a valid PNG signature
    expect(stegoPng.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);

    // Extract and unlock the vault
    const extracted = extractVaultFromPng(stegoPng);
    expect(extracted.equals(vaultBytes)).toBe(true);

    const parsedVault = JSON.parse(extracted.toString('utf8'));
    const reopened = unlockVault(parsedVault, 'StegoPassword#2026');
    expect(reopened.vaultFile.header.vaultName).toBe('Stego Test');
    zeroize(reopened.dek);
  });

  it('rejects normal PNGs with no hidden vault and rejects undersized carrier PNGs', () => {
    const plainPng = generateCarrierPng(120, 120);
    expect(() => extractVaultFromPng(plainPng)).toThrow(/no se detectó/i);

    const tinyCarrier = generateCarrierPng(16, 16); // only 96 bytes LSB capacity
    const bigPayload = randomBytes(4096); // incompressible ciphertext
    expect(() => embedVaultInPng(tinyCarrier, bigPayload)).toThrow(/demasiado pequeña/i);
  });
});
