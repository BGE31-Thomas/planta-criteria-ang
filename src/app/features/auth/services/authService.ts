import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { defer, firstValueFrom, from, Observable, switchMap, tap, timeout } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Router } from '@angular/router';
import { CanActivateFn } from '@angular/router';
import { AuthSession, JwtClaims } from '../models/auth.session';


export const superAdminGuard: CanActivateFn = () => {

  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.hasRole('SUPER_ADMIN')) {
    return true;
  }

  return router.createUrlTree(['/']);
};

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  userId: number;
  email: string;
  username: string;
  roles?: string[];
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {


  private readonly http = inject(HttpClient);

  private readonly router = inject(Router);

  private readonly tokenKey = 'tk_id_token';

  private readonly userKey = 'tk_current_user';

  private readonly apiUrl = `${environment.apiUrl}`;

  // État initial restauré depuis le localStorage.
  private readonly tokenState = signal<string | null>(
    localStorage.getItem(this.tokenKey)
  );

  private readonly userState = signal<AuthResponse | null>(
    this.getStoredUser()
  );

  private expirationTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly session = signal<AuthSession | null>(null);

  readonly token = computed(() =>
    this.session()?.token ?? null
  );

  readonly currentUser = computed(() =>
    this.session()?.user ?? null
  );

  readonly isAuthenticated = computed(() =>
    this.session() !== null
  );

  readonly sessionError = signal<string | null>(null);

  private refreshTimer: ReturnType<typeof setTimeout> | null = null;

  private generation = 0;

  private refreshInFlight: {
    generation: number;
    promise: Promise<AuthSession | null>;
  } | null = null;

  private authQueue: Promise<void> = Promise.resolve();

  private decodeToken(token: string): JwtClaims {

    const parts = token.split('.');

    if (parts.length !== 3) {
      throw new Error('JWT invalide.');
    }

    const base64 = parts[1]
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    const padded = base64.padEnd(
      Math.ceil(base64.length / 4) * 4,
      '='
    );

    const bytes = Uint8Array.from(
      atob(padded),
      character => character.charCodeAt(0)
    );

    return JSON.parse(
      new TextDecoder().decode(bytes)
    ) as JwtClaims;
  }

  private createSession(response: AuthResponse): AuthSession {

    const claims = this.decodeToken(response.token);

    if (
      typeof claims.sid !== 'string' ||
      !Number.isSafeInteger(claims.exp) ||
      !Number.isSafeInteger(claims.session_exp) ||
      claims.exp > claims.session_exp ||
      claims.exp * 1000 <= Date.now()
    ) {
      throw new Error('Session invalide.');
    }

    const roles = Array.isArray(claims.roles)
      ? claims.roles
          .filter(role => typeof role === 'string')
          .map(role => role.replace(/^ROLE_/, ''))
      : [];

    return {
      token: response.token,
      sessionId: claims.sid,
      accessExpiresAt: claims.exp * 1000,
      sessionExpiresAt: claims.session_exp * 1000,

      user: {
        id: response.userId,
        email: response.email,
        username: response.username,
        roles
      }
    };
  }

  private withAuthLock<T>(
    operation: () => Promise<T>
  ): Promise<T> {

    if (navigator.locks) {

      return navigator.locks.request(
        'planta-criteria-auth',
        () => operation()
      );

    }

    const result = this.authQueue.then(operation);

    this.authQueue = result.then(
      () => undefined,
      () => undefined
    );

    return result;
  }

  private async getCsrfToken(): Promise<void> {

    await firstValueFrom(
      this.http
        .get<void>('/api/auth/csrf')
        .pipe(timeout(15000))
    );
  }

  private setSession(session: AuthSession): void {

    this.session.set(session);

    this.sessionError.set(null);

    this.startExpirationTimer(session);
  }



  hasRole(role: string): boolean {

    const normalizedRole =
      role.replace(/^ROLE_/, '');

    return this.currentUser()
      ?.roles.includes(normalizedRole) ?? false;
  }

  private startExpirationTimer(session: AuthSession): void {

    if (this.refreshTimer !== null) {
      clearTimeout(this.refreshTimer);
    }

    const lastAccessToken =
      session.accessExpiresAt >= session.sessionExpiresAt;

    const nextActionAt = lastAccessToken
      ? session.sessionExpiresAt
      : session.accessExpiresAt - 30000;

    const delay = Math.max(
      0,
      nextActionAt - Date.now()
    );

    this.refreshTimer = setTimeout(() => {

      if (this.session()?.token !== session.token) {
        return;
      }

      if (Date.now() >= session.sessionExpiresAt) {

        this.clearLocalSession();

        this.sessionError.set('Votre session a expiré.');

        void this.router.navigateByUrl('/auth/login');

        return;
      }

      void this.renewSession(
        session.sessionId,
        true
      );

    }, delay);
  }

  async getValidSession(): Promise<AuthSession | null> {

    const session = this.session();

    if (!session) {
      return null;
    }

    const now = Date.now();

    if (now >= session.sessionExpiresAt) {

      this.clearLocalSession();

      void this.router.navigateByUrl('/auth/login');

      return null;
    }

    const lastAccessToken =
      session.accessExpiresAt >= session.sessionExpiresAt;

    if (
      session.accessExpiresAt > now &&
      (
        lastAccessToken ||
        session.accessExpiresAt - now > 30000
      )
    ) {

      return session;
    }

    return this.renewSession(
      session.sessionId,
      true
    );
  }

  async recoverSession(
    previousSession: AuthSession
  ): Promise<AuthSession | null> {

    const current = this.session();

    if (
      !current ||
      current.sessionId !== previousSession.sessionId
    ) {
      return null;
    }

    // Une autre requête a déjà renouvelé le JWT
    if (
      current.token !== previousSession.token &&
      current.accessExpiresAt > Date.now()
    ) {

      return current;
    }

    return this.renewSession(
      current.sessionId,
      true
    );
  }

  async restoreSession(): Promise<void> {

    // Supprimer définitivement les anciens stockages
    localStorage.removeItem('tk_id_token');

    localStorage.removeItem('tk_current_user');

    await this.renewSession(
      null,
      false
    );
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }


  getTokenExpiration(): number | null {

    const token = this.getToken();

    if (!token) {
      return null;
    }

    try {
      const payload = JSON.parse(
        atob(token.split('.')[1])
      );

      return payload.exp * 1000;

    } catch {
      return null;
    }
  }


  /**
   * Connexion à l'API Spring Boot.
   */
  login(request: LoginRequest): Observable<AuthResponse> {

    return defer(() => {

      this.clearLocalSession();

      const generation = this.generation;

      return from(
        this.withAuthLock(async () => {

          if (generation !== this.generation) {
            throw new Error('Connexion annulée.');
          }

          await this.getCsrfToken();

          const response = await firstValueFrom(

            this.http.post<AuthResponse>(
              `api/auth/login`,
              request
            ).pipe(timeout(15000))

          );

          if (generation !== this.generation) {
            throw new Error('Connexion annulée.');
          }

          this.setSession(
            this.createSession(response)
          );

          return response;

        })
      );
    });
  }

  private renewSession(
    expectedSessionId: string | null,
    redirectOnFailure: boolean
  ): Promise<AuthSession | null> {

    const generation = this.generation;

    if (
      this.refreshInFlight &&
      this.refreshInFlight.generation === generation
    ) {

      return this.refreshInFlight.promise;
    }

    const promise = this.withAuthLock(async () => {

      if (generation !== this.generation) {
        return null;
      }

      await this.getCsrfToken();

      const response = await firstValueFrom(

        this.http.post<AuthResponse>(
          `/api/auth/refresh`,
          {}
        ).pipe(timeout(15000))

      );

      if (generation !== this.generation) {
        return null;
      }

      const renewedSession =
        this.createSession(response);

      if (
        expectedSessionId !== null &&
        renewedSession.sessionId !== expectedSessionId
      ) {

        throw new Error(
          'La session du navigateur a changé.'
        );
      }

      this.setSession(renewedSession);

      return renewedSession;

    }).catch((error: unknown) => {

      if (generation !== this.generation) {
        return null;
      }

      this.clearLocalSession();

      if (
        redirectOnFailure ||
        !(error instanceof HttpErrorResponse &&
          error.status === 401)
      ) {

        this.sessionError.set(
          'Session expirée ou renouvellement impossible.'
        );
      }

      if (redirectOnFailure) {
        void this.router.navigateByUrl('/auth/login');
      }

      return null;
    });

    this.refreshInFlight = {
      generation,
      promise
    };

    void promise.then(() => {

      if (this.refreshInFlight?.promise === promise) {
        this.refreshInFlight = null;
      }

    });

    return promise;
  }

  /**
   * Restauration des informations utilisateur.
   */
  private getStoredUser(): AuthResponse | null {

    const token = localStorage.getItem(this.tokenKey);
    const user = localStorage.getItem(this.userKey);

    if (!token || !user) {
      return null;
    }

    try {
      return {
        ...JSON.parse(user),
        token
      } as AuthResponse;
    } catch {
      return null;
    }
  }

  /**
   * Déconnexion.
   */
  async logout(): Promise<boolean> {

    this.clearLocalSession();

    const generation = this.generation;

    let confirmed = false;

    try {

      await this.withAuthLock(async () => {

        if (generation !== this.generation) {
          return;
        }

        await this.getCsrfToken();

        await firstValueFrom(

          this.http.post<void>(
            `/api/auth/logout`,
            {}
          ).pipe(timeout(15000))

        );

        confirmed = true;
      });

    } catch {

      this.sessionError.set(
        'La déconnexion côté serveur n’a pas pu être confirmée.'
      );
    }

    if (generation === this.generation) {

      await this.router.navigateByUrl(
        '/auth/login'
      );
    }

    return confirmed;
  }

  register(data: {
    email: string;
    username: string;
    password: string;
  }) {
    return this.http.post(
      `register`,
      data
    );
  }

  verifyAccount(token: string) {
    return this.http.get<{ message: string }>(
      `/api/auth/verify`,
      {
        params: { token }
      }
    );
  }

  forgotPassword(email: string) {
    return this.http.post<{ message: string }>(
      `${this.apiUrl}/auth/forgot-password`,
      { email }
    );
  }

  resetPassword(token: string, password: string) {
    return this.http.post<{ message: string }>(
      `${this.apiUrl}/auth/reset-password`,
      { token, password }
    );
  }

  private clearLocalSession(): void {

    this.generation++;

    if (this.refreshTimer !== null) {

      clearTimeout(this.refreshTimer);

      this.refreshTimer = null;
    }

    this.session.set(null);
  }
}
