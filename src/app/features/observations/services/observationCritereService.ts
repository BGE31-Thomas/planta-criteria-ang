import { HttpClient } from "@angular/common/http";
import { Service, inject } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "../../../../environments/environment";
import { ObservationCritere } from "../models/ObservationCritere";
import { ObsCritereEdit } from "../models/ObsCritereEdit";

@Service()
export class ObservationCritereService {
    private GET_ALL_URL = environment.java_server+'/api/observationsCritere';
    private http = inject(HttpClient);

    updateStatut(
          obsCritereEdit: ObsCritereEdit
        ): Observable<ObservationCritere> {

          return this.http.put<ObservationCritere>(
            `${this.GET_ALL_URL}/statut`, obsCritereEdit
          );
    }
    
}
