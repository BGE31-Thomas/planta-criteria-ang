import { inject } from '@angular/core';

import { DOCUMENT } from '@angular/common';

import {
  HttpInterceptorFn,
  HttpErrorResponse
} from '@angular/common/http';

import {
  from,
  switchMap,
  catchError,
  throwError
} from 'rxjs';

import { AuthService } from '../../features/auth/services/authService';

export const authInterceptor: HttpInterceptorFn = (
  request,
  next
) => {
  console.log('INTERCEPTEUR JWT :', request.method, request.url);
  const document = inject(DOCUMENT);

  const requestUrl = new URL(
    request.url,
    document.baseURI
  );

  const apiUrl = new URL(
    '/api',
    document.baseURI
  );

  const isApiRequest =
    requestUrl.origin === apiUrl.origin &&
    requestUrl.pathname.startsWith('/api/');

  if (!isApiRequest) {
    return next(request);
  }

  const publicAuthPaths = [
    '/api/auth/login',
    '/api/auth/register',
    '/api/auth/verify',
    '/api/auth/csrf',
    '/api/auth/refresh',
    '/api/auth/logout',
    '/api/auth/forgot-password',
    '/api/auth/reset-password',
    '/api/auth/password/forgot',
    '/api/auth/password/reset'
  ];

  if (publicAuthPaths.includes(requestUrl.pathname)) {
    return next(request);
  }

  const authService = inject(AuthService);

  return from(authService.getValidSession()).pipe(

    switchMap(session => {
      console.log('SESSION DISPONIBLE :', !!session);
      if (!session) {

        return throwError(() =>
          new HttpErrorResponse({
            status: 401,
            statusText: 'Session invalide',
            url: request.url
          })
        );
      }

      const authenticatedRequest = request.clone({
        setHeaders: {
          Authorization: `Bearer ${session.token}`
        }
      });

      return next(authenticatedRequest).pipe(

        catchError((error: unknown) => {

          if (
            !(error instanceof HttpErrorResponse) ||
            error.status !== 401
          ) {

            return throwError(() => error);
          }

          return from(
            authService.recoverSession(session)
          ).pipe(

            switchMap(renewedSession => {

              if (!renewedSession) {

                return throwError(() => error);
              }

              // Ne pas rejouer automatiquement
              // les opérations d'écriture
              if (
                request.method !== 'GET' &&
                request.method !== 'HEAD'
              ) {

                return throwError(() => error);
              }

              return next(
                request.clone({
                  setHeaders: {
                    Authorization:
                      `Bearer ${renewedSession.token}`
                  }
                })
              );
            })
          );
        })
      );
    })
  );
};