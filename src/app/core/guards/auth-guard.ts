import { inject } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { AuthService } from "../../features/auth/services/authService";

export const authGuard: CanActivateFn = async () => {

  const authService = inject(AuthService);

  const router = inject(Router);

  const session = await authService.getValidSession();

  return session
    ? true
    : router.createUrlTree(['/auth/login']);
};