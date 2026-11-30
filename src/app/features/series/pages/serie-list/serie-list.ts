import { Component, inject, OnInit, signal } from '@angular/core';
import { SerieService } from '../../services/SerieService';
import { SerieUpdEdit } from '../../models/SerieUpdEdit';
import { Labels } from '../../../../utils/Labels';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterModule } from '@angular/router';
import { DatePipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';

@Component({
  imports: [
    MatButtonModule,
    MatIconModule,
    MatIconModule,
    MatCardModule,
    MatChipsModule,
    DatePipe,
    RouterModule
  ],
  selector: 'app-serie-list',
  styleUrl: './serie-list.scss',
  templateUrl: './serie-list.html',
})
export class SerieList implements OnInit {
   
    series = signal<SerieUpdEdit[]>([]);
    private readonly serieService = inject(SerieService)
    readonly labels = new Labels();
    private readonly router = inject(Router)

     ngOnInit(): void {
      this.serieService.getAllByUser().subscribe(series=>{
        this.series.set(series);
      });
    }

    moveToCollection(serie: SerieUpdEdit): void{
      this.router.navigate(['/serie/' + serie.id + '/' + serie.slug])
    }
}
