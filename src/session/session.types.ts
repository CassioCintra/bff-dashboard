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

export interface Session {
  user: User;
  tokens: Tokens;
  expiresAt: number;
}

const RENEWAL_MARGIN_MILLIS = 30_000;

export function needsRenewal(session: Session, now = Date.now()): boolean {
  return session.tokens.accessTokenExpiresAt - RENEWAL_MARGIN_MILLIS <= now;
}
