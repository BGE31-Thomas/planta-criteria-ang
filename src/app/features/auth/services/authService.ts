import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, switchMap, tap } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Router } from '@angular/router';
import { CanActivateFn } from '@angular/router';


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

  readonly token = this.tokenState.asReadonly();

  readonly currentUser = this.userState.asReadonly();

  private expirationTimer: ReturnType<typeof setTimeout> | null = null;

  hasRole(role: string): boolean {

    const roles = this.userState()?.roles ?? [];

    if (roles.includes('SUPER_ADMIN')) {
      return ['USER', 'ADMIN', 'SUPER_ADMIN'].includes(role);
    }

    if (roles.includes('ADMIN')) {
      return ['USER', 'ADMIN'].includes(role);
    }

    return roles.includes(role);
  }

  startExpirationTimer(): void {

    if (this.expirationTimer) {
      clearTimeout(this.expirationTimer);
    }

    const expiration = this.getTokenExpiration();

    if (!expiration) {
      this.logout();
      return;
    }

    const remainingTime = expiration - Date.now();

    if (remainingTime <= 0) {
      this.logout();
      return;
    }

    this.expirationTimer = setTimeout(() => {
      this.logout();
    }, remainingTime);
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  isAuthenticated(): boolean {

    const token = this.getToken();

    if (!token) {
      return false;
    }

    const expiration = this.getTokenExpiration();

    if (!expiration) {
      return false;
    }

    return Date.now() < expiration;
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

    return this.http
      .get<void>('/api/auth/csrf')
      .pipe(

        switchMap(() =>
          this.http.post<AuthResponse>(
            '/api/auth/login',
            request
          )
        ),

        tap(response => {
          this.setSession(response);
        })

      );
  }

  /**
   * Enregistrement du token et des informations utilisateur.
   */
  private setSession(response: AuthResponse): void {

    localStorage.setItem(this.tokenKey, response.token);

    localStorage.setItem(
      this.userKey,
      JSON.stringify({
        userId: response.userId,
        email: response.email,
        username: response.username,
        roles: response.roles
      })
    );

    this.tokenState.set(response.token);
    this.userState.set(response);
    this.startExpirationTimer();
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
  logout(): void {

    if (this.expirationTimer) {
      clearTimeout(this.expirationTimer);
      this.expirationTimer = null;
    }

    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);

    this.tokenState.set(null);
    this.userState.set(null);

    this.router.navigateByUrl('/auth/login', {
      replaceUrl: true
    });
    this.userState.set(null);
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
      `${this.apiUrl}/verify`,
      {
        params: { token }
      }
    );
  }

  forgotPassword(email: string) {
    return this.http.post<{ message: string }>(
      `${this.apiUrl}/forgot-password`,
      { email }
    );
  }

  resetPassword(token: string, password: string) {
    return this.http.post<{ message: string }>(
      `${this.apiUrl}/reset-password`,
      { token, password }
    );
  }
}
