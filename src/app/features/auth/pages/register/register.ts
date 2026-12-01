import { Component, inject, signal } from '@angular/core';
import {
  FormBuilder,
  Validators,
  ReactiveFormsModule,
  AbstractControl,
  ValidationErrors,
  ValidatorFn
} from '@angular/forms';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../services/authService'; 
import { MatCardModule } from '@angular/material/card';
import { HttpErrorResponse } from '@angular/common/http';

export const passwordValidator: ValidatorFn = (
  control: AbstractControl
): ValidationErrors | null => {

  const password = control.value || '';

  const valid =
    password.length >= 13 &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^a-zA-Z0-9]/.test(password);

  return valid ? null : { passwordStrength: true };
};

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule
  ],
  templateUrl: './register.html',
  styleUrl: './register.scss'
})
export class Register {

  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  errorMessage: string = "";

  hidePassword = true;

  erreur = signal<string | null>(null);
  message = signal<string | null>(null);

  passwordMatchValidator: ValidatorFn = (
    control: AbstractControl
  ): ValidationErrors | null => {

    const password = control.get('password')?.value;
    const confirmPassword = control.get('confirmPassword')?.value;

    if (!confirmPassword) {
      return null;
    }

    return password === confirmPassword
      ? null
      : { passwordMismatch: true };
  };

  registerForm = this.fb.group({
    email: ['', [
      Validators.required,
      Validators.email
    ]],

    username: ['', [
      Validators.required,
      Validators.minLength(3)
    ]],

    password: ['', [
      Validators.required,
      passwordValidator
    ]],

    confirmPassword: ['', Validators.required]

  }, {
    validators: this.passwordMatchValidator
  });

  

  get password() {
    return this.registerForm.get('password');
  }

  get passwordRules() {
    const value = this.password?.value || '';

    return [
      {
        label: 'Au moins 13 caractères',
        valid: value.length >= 13
      },
      {
        label: 'Une lettre minuscule',
        valid: /[a-z]/.test(value)
      },
      {
        label: 'Une lettre majuscule',
        valid: /[A-Z]/.test(value)
      },
      {
        label: 'Un chiffre',
        valid: /[0-9]/.test(value)
      },
      {
        label: 'Un caractère spécial',
        valid: /[^a-zA-Z0-9]/.test(value)
      }
    ];
  }

  submit(): void {

    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    const { email, username, password } = this.registerForm.getRawValue();

    this.authService.register({
      email: email!,
      username: username!,
      password: password!
    }).subscribe({
      next: (response) => {
        this.erreur.set(null);
        this.message.set('Inscription réussie ! Veuillez vérifier votre e-mail pour confirmer votre compte.');
        
      },
      error: (error: HttpErrorResponse) => {
        this.message.set(null);
        if (error.status === 409) {
          this.erreur.set(
            error.error?.message ?? 'Cette adresse e-mail ou ce nom d’utilisateur existe déjà.'
          );
          
        } else {
          this.erreur.set('Une erreur est survenue lors de l’inscription.');
        
        }
      }
    });
  }
}