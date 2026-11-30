import { inject, Service } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Observable, shareReplay, map } from 'rxjs';
import { ObservationUpdEdit } from '../models/ObservationUpdEdit';
import { IObservationUpdEdit } from '../interfaces/IObservationUpdEdit';
import { SerieUpdEdit } from '../../series/models/SerieUpdEdit';


@Service()
export class ObservationService {
    private GET_ALL_URL = environment.java_server+'/api/observations';
    private http = inject(HttpClient);

    add(observation: ObservationUpdEdit): Observable<ObservationUpdEdit> {
        return this.http.post<IObservationUpdEdit>(this.GET_ALL_URL, observation.toJson(),{}).pipe(
            map(observationJson => ObservationUpdEdit.fromJson(observationJson))
        );
    }

}
