import { Component, inject, signal } from '@angular/core';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { AuthService } from '../../../features/auth/services/authService';

@Component({
  selector: 'app-header',
  imports: [
    MatToolbarModule,
    MatButtonModule,
    MatIconModule
  ],
  templateUrl: './page-header.html',
  styleUrl: './page-header.scss'
})
export class Header {

  readonly authService = inject(AuthService);

  readonly deconnexionEnCours = signal(false);

  async logout(): Promise<void> {

    if (this.deconnexionEnCours()) {
      return;
    }

    this.deconnexionEnCours.set(true);

    try {
      await this.authService.logout();
    } finally {
      this.deconnexionEnCours.set(false);
    }
  }
}
