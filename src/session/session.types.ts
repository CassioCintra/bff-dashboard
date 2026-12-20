export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Tokens {
  accessToken: string;
  accessTokenExpiresAt: number;
  refreshToken: string;
}

export interface Origin {
  browser: string | null;
  system: string | null;
  address: string;
  openedAt: number;
}

export interface Session {
  user: User;
  tokens: Tokens;
  expiresAt: number;
  origin?: Origin;
}

export interface ActiveSession extends Session {
  id: string;
}

export interface SessionUse {
  id: string;
  session: Session;
  lastUsedAt: number;
}

export interface SessionSummary {
  id: string;
  current: boolean;
  browser: string | null;
  system: string | null;
  address: string | null;
  openedAt: string | null;
  lastUsedAt: string;
}

const RENEWAL_MARGIN_MILLIS = 30_000;

export function needsRenewal(session: Session, now = Date.now()): boolean {
  return session.tokens.accessTokenExpiresAt - RENEWAL_MARGIN_MILLIS <= now;
}
