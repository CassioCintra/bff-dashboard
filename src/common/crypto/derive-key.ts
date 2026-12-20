import { hkdfSync } from 'node:crypto';

const KEY_BYTES = 32;

export function deriveKey(secret: Buffer, purpose: string): Buffer {
  return Buffer.from(hkdfSync('sha256', secret, '', purpose, KEY_BYTES));
}
