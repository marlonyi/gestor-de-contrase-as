/** Descifra en un hilo aparte para que la pantalla no se congele. */
import type { VaultFile } from '../core/types';
import { openVault } from './openVault';

self.onmessage = async (
  event: MessageEvent<{ vault: VaultFile; password: string; keyfile: Uint8Array<ArrayBuffer> | null }>
) => {
  const { vault, password, keyfile } = event.data;
  try {
    const payload = await openVault(vault, password, keyfile);
    self.postMessage({ ok: true, payload });
  } catch (error) {
    self.postMessage({ ok: false, error: (error as Error).message });
  }
};
