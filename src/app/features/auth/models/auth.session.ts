export interface AuthenticatedUser {
  id: number;
  email: string;
  username: string;
  roles: string[];
}

export interface AuthSession {
  token: string;
  sessionId: string;
  accessExpiresAt: number;
  sessionExpiresAt: number;
  user: AuthenticatedUser;
}

export interface JwtClaims {
  sub: string;
  sid: string;
  exp: number;
  session_exp: number;
  roles?: string[];
}