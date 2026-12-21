import { Component, inject, signal } from '@angular/core';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { finalize } from 'rxjs';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../services/authService';
import { HttpErrorResponse } from '@angular/common/http';
import {MAT_SNACK_BAR_DATA} from '@angular/material/snack-bar';


@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatProgressSpinnerModule,
    RouterLink
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class LoginComponent {

  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly snackBar = inject(MAT_SNACK_BAR_DATA);

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly hidePassword = signal(true);

  readonly form = this.fb.nonNullable.group({
    email: ['', [
      Validators.required,
      Validators.email
    ]],
    password: ['', [
      Validators.required
    ]]
  });

  submit(): void {

    if (this.form.invalid || this.loading()) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    this.authService.login(this.form.getRawValue())
      .pipe(
        finalize(() => this.loading.set(false))
      )
      .subscribe({
        next: () => {

          const returnUrl =
            this.route.snapshot.queryParamMap.get('returnUrl');
          console.log(returnUrl);
          // Éviter une redirection vers un site externe.
          const destination =
            returnUrl?.startsWith('/') &&
            !returnUrl.startsWith('//')
              ? returnUrl
              : '/plants/search';

          void this.router.navigateByUrl(destination);
        },

        error: (error: HttpErrorResponse) => {

          if (error.status === 429) {

            const retryAfter = Number(
              error.headers.get('Retry-After') ?? 0
            );

            this.snackBar.open(
              retryAfter > 0
                ? `Trop de tentatives. Réessayez dans ${retryAfter} secondes.`
                : 'Trop de tentatives. Réessayez ultérieurement.',
              'Fermer',
              {
                duration: 6000
              }
            );

            return;
          }

          // Gestion existante des autres erreurs

        }
      });
  }
}
