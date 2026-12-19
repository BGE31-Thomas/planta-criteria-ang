import { inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';

import {
  HttpInterceptorFn,
  HttpErrorResponse
} from '@angular/common/http';

import { catchError, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { AuthService } from '../../features/auth/services/authService';

export const authInterceptor: HttpInterceptorFn = (
  request,
  next
) => {

  const authService = inject(AuthService);
  const document = inject(DOCUMENT);

  const apiUrl = new URL(
    environment.java_server,
    document.baseURI
  );

  const requestUrl = new URL(
    request.url,
    document.baseURI
  );

  const apiPath = apiUrl.pathname.replace(/\/+$/, '');

  const isApiRequest =
    requestUrl.origin === apiUrl.origin &&
    (
      requestUrl.pathname === apiPath ||
      requestUrl.pathname.startsWith(`${apiPath}/`)
    );

  // Ne jamais transmettre le JWT à une API externe
  if (!isApiRequest) {
    return next(request);
  }

  const publicAuthPaths = [
    `${apiPath}/auth/login`,
    `${apiPath}/auth/register`,
    `${apiPath}/auth/verify`,
    `${apiPath}/auth/password/forgot`,
    `${apiPath}/auth/password/reset`
  ];

  // Pas de JWT sur les routes publiques
  if (publicAuthPaths.includes(requestUrl.pathname)) {
    return next(request);
  }

  const token = localStorage.getItem('tk_id_token');

  if (!token) {
    return next(request);
  }

  const authenticatedRequest = request.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`
    }
  });

  return next(authenticatedRequest).pipe(

    catchError((error: HttpErrorResponse) => {

      if (
        error.status === 401 &&
        localStorage.getItem('tk_id_token') === token
      ) {

        authService.logout();

      }

      return throwError(() => error);

    })

  );
};