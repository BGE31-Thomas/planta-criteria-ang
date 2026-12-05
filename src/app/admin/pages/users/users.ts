import { Component, OnInit, inject, signal } from '@angular/core';

import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import { AdminService } from '../../services/AdminService';
import { UserAdmin } from '../../models/UserAdmin';
import { AuthService } from '../../../features/auth/services/authService';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [
    MatCardModule,
    MatTableModule,
    MatSlideToggleModule,
    MatChipsModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  templateUrl: './users.html',
  styleUrl: './users.scss'
})
export class UsersComponent implements OnInit {

  private adminService = inject(AdminService);
  private snackBar = inject(MatSnackBar);
  private readonly authService = inject(AuthService);

  users = signal<UserAdmin[]>([]);

  loading = signal<boolean>(true);

  savingIds = signal<Set<number>>(new Set());

  displayedColumns = [
    'username',
    'email',
    'role'
  ];

  ngOnInit(): void {
    this.loadUsers();
  }

  /**
   * Chargement des utilisateurs
   */
  loadUsers(): void {

    this.loading.set(true);

    this.adminService.getUsers().subscribe({

      next: users => {
        this.users.set(users);
        this.loading.set(false);
      },

      error: error => {
        console.error(error);

        this.loading.set(false);

        this.snackBar.open(
          'Impossible de récupérer les utilisateurs.',
          'Fermer',
          { duration: 4000 }
        );
      }

    });
  }

  /**
   * Modification du rôle ADMIN
   */
  updateRole(user: UserAdmin, admin: boolean): void {

    this.savingIds.update(ids => {
      const updated = new Set(ids);
      updated.add(user.id);
      return updated;
    });

    this.adminService.updateRole(user.id, admin).subscribe({

      next: () => {

        this.users.update(users =>
          users.map(u =>
            u.id === user.id
              ? { ...u, admin }
              : u
          )
        );

        this.snackBar.open(
          admin
            ? `${user.username} est maintenant administrateur.`
            : `${user.username} n'est plus administrateur.`,
          'Fermer',
          { duration: 3000 }
        );

        this.finishSaving(user.id);
      },

      error: error => {

        console.error(error);

        this.snackBar.open(
          'Impossible de modifier le rôle.',
          'Fermer',
          { duration: 4000 }
        );

        this.finishSaving(user.id);

        // Rechargement pour retrouver l'état réel
        this.loadUsers();
      }

    });
  }

  private finishSaving(id: number): void {

    this.savingIds.update(ids => {
      const updated = new Set(ids);
      updated.delete(id);
      return updated;
    });
  }

  isSaving(id: number): boolean {
    return this.savingIds().has(id);
  }
}