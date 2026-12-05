import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { UserAdmin } from '../models/UserAdmin';


@Injectable({
  providedIn: 'root'
})
export class AdminService {

  private http = inject(HttpClient);

  private apiUrl = environment.java_server + '/api/admin/users';

  /**
   * Récupération des utilisateurs
   */
  getUsers(): Observable<UserAdmin[]> {
    return this.http.get<UserAdmin[]>(this.apiUrl);
  }

  /**
   * Attribution ou retrait du rôle ADMIN
   */
  updateRole(id: number, admin: boolean): Observable<void> {
    return this.http.put<void>(
      `${this.apiUrl}/${id}/role`,
      { admin }
    );
  }
}