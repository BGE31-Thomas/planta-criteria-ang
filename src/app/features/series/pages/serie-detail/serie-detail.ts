import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';

import { MatExpansionModule } from '@angular/material/expansion';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { finalize } from 'rxjs';
import { ObservationCritereService } from '../../../observations/services/observationCritereService';
import { Statut } from '../../../statuts/models/Statut';
import { StatutService } from '../../../statuts/services/StatutService';
import { SerieDetail } from '../../models/SerieDetail';
import { SerieService } from '../../services/SerieService';
import { ObservationCritere } from '../../../observations/models/ObservationCritere';
import { Source } from '../../../sources/models/Source';
import { Labels } from '../../../../utils/Labels';
import { MatButtonModule } from '@angular/material/button';
import { ObsCritereEdit } from '../../../observations/models/ObsCritereEdit';

@Component({
  selector: 'app-serie-detail',
  standalone: true,
  imports: [
    CommonModule,
    MatExpansionModule,
    MatSelectModule,
    MatFormFieldModule,
    MatIconModule,
    MatProgressSpinnerModule,
    DatePipe,
    RouterModule,
    MatButtonModule
  ],
  templateUrl: './serie-detail.html',
  styleUrl: './serie-detail.scss'
})
export class SerieDetailPage implements OnInit {

  private route = inject(ActivatedRoute);
  private serieService = inject(SerieService);
  private observationCritereService = inject(ObservationCritereService);
  private statutService = inject(StatutService);
  labels = new Labels();
  serie = signal<SerieDetail | null>(null);
  statuts = signal<Statut[]>([]);

  chargement = signal(true);
  erreur = signal<string | null>(null);

  // Identifiants des critères en cours d'enregistrement
  enregistrement = signal<number[]>([]);

  regrouperParSource(observationsCritere: ObservationCritere[]) {
    const groupes = new Map<number, {
      source: Source;
      criteres: ObservationCritere[];
    }>();

    observationsCritere.forEach(item => {
      const source = item.critere.source;

      if (!source) return;

      if (!groupes.has(source.id)) {
        groupes.set(source.id, {
          source,
          criteres: []
        });
      }

      groupes.get(source.id)!.criteres.push(item);
    });

    return Array.from(groupes.values())
      .map(groupe => ({
        ...groupe,
        criteres: groupe.criteres.sort(
          (a, b) => a.critere.id - b.critere.id
        )
      }))
      .sort((a, b) => a.source.id - b.source.id);
  }

  ngOnInit(): void {
    
    const id = Number(this.route.snapshot.paramMap.get('id'));
    const slug = this.route.snapshot.paramMap.get('slug') || '';

    if (!id || !Number.isInteger(id)) {
      this.erreur.set('Identifiant de série invalide.');
      this.chargement.set(false);
      return;
    }

    this.chargerSerie(id, slug);
    this.chargerStatuts();
  }

  /**
   * Récupération du détail de la série
   */
  chargerSerie(id: number, slug: string): void {

    this.serieService.getDetail(id, slug).subscribe({

      next: serie => {
        console.log(serie);
        this.serie.set(serie);
        this.chargement.set(false);
      },

      error: () => {
        this.erreur.set(
          'Impossible de charger le détail de cette série.'
        );
        this.chargement.set(false);
      }

    });
  }

  /**
   * Récupération des statuts disponibles
   */
  chargerStatuts(): void {

    this.statutService.getAll().subscribe({

      next: statuts => {
        this.statuts.set(statuts);
      },

      error: () => {
        this.erreur.set(
          'Impossible de récupérer les statuts.'
        );
      }

    });
  }

  /**
   * Modification du statut d'un critère observé
   */
  changerStatut(
    item: ObservationCritere,
    statutId: number
  ): void {

    // Évite les modifications simultanées du même critère
    if (this.enregistrement().includes(item.id)) {
      return;
    }

    const nouveauStatut = this.statuts().find(
      statut => statut.id === statutId
    );

    if (!nouveauStatut || item.statut.id === statutId) {
      return;
    }

    this.enregistrement.update(ids => [
      ...ids,
      item.id
    ]);

    this.erreur.set(null);
    let obsCritere: ObsCritereEdit = new ObsCritereEdit();
    obsCritere.observation_id = item.id;
    obsCritere.critere_id = item.critere.id;
    obsCritere.statut_id = statutId;
    obsCritere.slug = item.slug;
    this.observationCritereService
      .updateStatut(obsCritere)
      .pipe(
        finalize(() => {
          this.enregistrement.update(ids =>
            ids.filter(id => id !== item.id)
          );
        })
      )
      .subscribe();
  }

  
}