import crypto from 'node:crypto';
import type { PasswordHealthIssue, PasswordHealthReport, VaultEntry } from './types';

export interface PasswordGeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous?: boolean;
}

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const NUMBERS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{}|;:,.<>?';
const AMBIGUOUS = new Set(['0', 'O', 'o', '1', 'l', 'I']);

const PASSPHRASE_WORDS = [
  'abismo', 'acero', 'aguila', 'alerta', 'almena', 'ambar', 'ancla', 'antena',
  'arrecife', 'astro', 'atlas', 'aurora', 'bambú', 'barco', 'bastion', 'brisa',
  'bronce', 'brujula', 'cactus', 'calma', 'camino', 'canela', 'canto', 'cascada',
  'cedro', 'ceniza', 'centella', 'ciclón', 'cima', 'cipres', 'cobalto', 'codigo',
  'cometa', 'coral', 'coraza', 'crater', 'cristal', 'cumbre', 'cuarzo', 'delta',
  'diamante', 'duna', 'eclipse', 'eco', 'enigma', 'esfera', 'espiga', 'estrella',
  'farol', 'fenix', 'flama', 'flecha', 'fogon', 'forja', 'fosil', 'galaxia',
  'gema', 'glaciar', 'granito', 'grifo', 'halcon', 'helice', 'hierro', 'horizonte',
  'iceberg', 'isla', 'jade', 'jaguar', 'jardin', 'jazmin', 'jinete', 'junco',
  'karma', 'krater', 'laguna', 'lanza', 'laser', 'laurel', 'lava', 'leyenda',
  'lince', 'lirio', 'llama', 'lluvia', 'lobo', 'loto', 'lucero', 'luna',
  'magma', 'marea', 'marfil', 'matriz', 'medusa', 'menta', 'meteoro', 'mirador',
  'molino', 'monarca', 'monte', 'muralla', 'nacar', 'nebula', 'nectar', 'niebla',
  'niquel', 'norte', 'nube', 'nucleo', 'oasis', 'oceano', 'octano', 'olivo',
  'omega', 'onda', 'onice', 'opalo', 'orbita', 'orion', 'oro', 'orquidea',
  'palma', 'pampa', 'pantera', 'papiro', 'perla', 'piedra', 'pinar', 'pionero',
  'piramide', 'planeta', 'plata', 'pluma', 'polar', 'polen', 'portal', 'pradera',
  'prisma', 'pulso', 'puma', 'quasar', 'quinto', 'radar', 'rafaga', 'rayo',
  'refugio', 'relampago', 'remolino', 'roble', 'roca', 'rubi', 'rumbo', 'runa',
  'sabana', 'sable', 'safiro', 'salitre', 'sauce', 'selva', 'senda', 'senial',
  'sierra', 'sigilo', 'silencio', 'silicio', 'sirena', 'sirio', 'solar', 'sombra',
  'sonido', 'templo', 'terreno', 'tesoro', 'tierra', 'tigre', 'titan', 'tormenta',
  'torre', 'tridente', 'trigo', 'trono', 'trueno', 'tulipan', 'tundra', 'turbina',
  'umbral', 'universo', 'urano', 'valle', 'vapor', 'vector', 'vela', 'veloz',
  'vendaval', 'vertice', 'viajero', 'viento', 'vigia', 'vikingo', 'violeta', 'volcan',
  'vortice', 'yunque', 'zafiro', 'zarza', 'zenit', 'zepelin', 'zorro', 'zurco',
];

function filterChars(charset: string, excludeAmbiguous: boolean): string {
  if (!excludeAmbiguous) return charset;
  return [...charset].filter((ch) => !AMBIGUOUS.has(ch)).join('');
}

/**
 * Generates a cryptographically strong password with zero modulo bias (`crypto.randomInt`)
 * and guarantees at least one character from each enabled class.
 */
export function generatePassword(options: PasswordGeneratorOptions): string {
  const length = Math.max(8, Math.min(128, Math.floor(options.length)));
  const exclude = Boolean(options.excludeAmbiguous);

  const pools: string[] = [];
  if (options.uppercase) pools.push(filterChars(UPPER, exclude));
  if (options.lowercase) pools.push(filterChars(LOWER, exclude));
  if (options.numbers) pools.push(filterChars(NUMBERS, exclude));
  if (options.symbols) pools.push(filterChars(SYMBOLS, exclude));

  if (pools.length === 0) {
    pools.push(LOWER, UPPER, NUMBERS);
  }

  const combined = pools.join('');
  const chars: string[] = [];

  // Guarantee at least one character per selected pool
  for (const pool of pools) {
    if (chars.length < length) {
      chars.push(pool[crypto.randomInt(0, pool.length)]);
    }
  }

  while (chars.length < length) {
    chars.push(combined[crypto.randomInt(0, combined.length)]);
  }

  // Cryptographic Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

/**
 * Generates a memorable high-entropy passphrase (offline word list + random number).
 */
export function generatePassphrase(wordCount = 5, separator = '-'): string {
  const count = Math.max(3, Math.min(10, Math.floor(wordCount)));
  const words: string[] = [];
  for (let i = 0; i < count; i++) {
    const word = PASSPHRASE_WORDS[crypto.randomInt(0, PASSPHRASE_WORDS.length)];
    words.push(word);
  }
  const num = crypto.randomInt(10, 100);
  words[crypto.randomInt(0, words.length)] += String(num);
  return words.join(separator);
}

/**
 * Estimates password entropy in bits based on character pool size and length.
 */
export function calculateEntropyBits(password: string): number {
  if (!password) return 0;
  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26;
  if (/[A-Z]/.test(password)) poolSize += 26;
  if (/[0-9]/.test(password)) poolSize += 10;
  if (/[^a-zA-Z0-9]/.test(password)) poolSize += 32;
  if (poolSize === 0) return 0;
  return Math.round(password.length * Math.log2(poolSize));
}

/**
 * 100% offline password health auditor aligned with NIST SP 800-63B
 * (flags weak/reused passwords and logins without 2FA; no arbitrary age rotation).
 */
export function auditVaultHealth(entries: VaultEntry[]): PasswordHealthReport {
  const passwordEntries = entries.filter((e) => !e.deletedAt && e.password && e.password.length > 0);
  const issues: PasswordHealthIssue[] = [];
  const passwordMap = new Map<string, VaultEntry[]>();

  let weakCount = 0;
  let reusedCount = 0;
  let no2faCount = 0;

  for (const entry of passwordEntries) {
    const pwd = entry.password!;
    const list = passwordMap.get(pwd) ?? [];
    list.push(entry);
    passwordMap.set(pwd, list);

    const entropy = calculateEntropyBits(pwd);
    if (entropy < 60 || pwd.length < 10) {
      weakCount++;
      issues.push({
        entryId: entry.id,
        entryTitle: entry.title,
        type: 'weak',
        severity: entropy < 40 ? 'high' : 'medium',
        message: `Entropía baja (${entropy} bits, ${pwd.length} caracteres). Recomendado: ≥ 65 bits.`,
      });
    }

    if (entry.category === 'login' && !entry.totpSecret) {
      no2faCount++;
      issues.push({
        entryId: entry.id,
        entryTitle: entry.title,
        type: 'no2fa',
        severity: 'low',
        message: 'Sin código 2FA (TOTP) guardado. Actívalo si el servicio lo permite.',
      });
    }
  }

  for (const [, group] of passwordMap.entries()) {
    if (group.length > 1) {
      reusedCount += group.length;
      for (const entry of group) {
        issues.push({
          entryId: entry.id,
          entryTitle: entry.title,
          type: 'reused',
          severity: 'high',
          message: `Contraseña reutilizada en ${group.length} cuentas diferentes.`,
        });
      }
    }
  }

  let score = 100;
  if (passwordEntries.length > 0) {
    const penalty =
      (weakCount / passwordEntries.length) * 50 +
      (reusedCount / passwordEntries.length) * 50;
    score = Math.max(0, Math.round(100 - penalty));
  }

  return {
    score,
    totalPasswords: passwordEntries.length,
    weakCount,
    reusedCount,
    no2faCount,
    issues,
  };
}
