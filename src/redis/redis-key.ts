import { createHash, randomBytes } from 'node:crypto';

const ID_BYTES = 32;

export function newId(): string {
  return randomBytes(ID_BYTES).toString('base64url');
}

export function digest(id: string): string {
  return createHash('sha256').update(id).digest('base64url');
}

export function redisKey(kind: string, id: string): string {
  return `bff:${kind}:${digest(id)}`;
}
