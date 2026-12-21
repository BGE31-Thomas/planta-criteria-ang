import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../services/authService';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

@Component({
  selector: 'app-verify',
  standalone: true,
  templateUrl: './verify.html',
  styleUrl: './verify.scss',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatProgressSpinnerModule
  ]
})
export class Verify implements OnInit {

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authService = inject(AuthService);

  loading = signal(true);
  success = signal(false);
  message = signal('');

  ngOnInit(): void {

    const token = this.route.snapshot.queryParamMap.get('token');

    if (!token) {
      this.loading.set(false);
      this.message.set('Lien de confirmation invalide.');
      return;
    }

    this.authService.verifyAccount(token).subscribe({

      next: (response) => {
        this.success.set(true);
        this.message.set(response.message);
        this.loading.set(false);
      },

      error: (error) => {
        this.message.set(
          error.error?.message ?? 'Impossible de confirmer votre compte.'
        );
        this.loading.set(false);
      }

    });
  }

  goToLogin(): void {
    this.router.navigate(['/auth/login']);
  }
}
