import { Component, inject, signal } from '@angular/core';
import { FormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/authService';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule
  ],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.scss'
})
export class ForgotPassword {

  private fb = inject(FormBuilder);
  private authService = inject(AuthService);

  loading = signal(false);
  success = signal('');
  error = signal('');

  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]]
  });

  submit(): void {

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.success.set('');

    this.authService.forgotPassword(
      this.form.value.email!
    ).subscribe({
      next: (response) => {
        this.success.set(response.message);
        this.loading.set(false);
      },
      error: () => {
        this.error.set("Une erreur est survenue lors de l'envoi.");
        this.loading.set(false);
      }
    });
  }
}