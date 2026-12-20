import { createHash, randomBytes } from 'node:crypto';

const ID_BYTES = 32;

export function newId(): string {
  return randomBytes(ID_BYTES).toString('base64url');
}

export function redisKey(kind: string, id: string): string {
  const digest = createHash('sha256').update(id).digest('base64url');
  return `bff:${kind}:${digest}`;
}
