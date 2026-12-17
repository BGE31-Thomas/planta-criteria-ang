import {
  Component,
  inject,
  input,
  signal,
  effect
} from '@angular/core';
import { ImageService } from '../../features/images/services/imageService';

@Component({
  selector: 'app-secure-image',
  standalone: true,
  imports: [],
  templateUrl: './secure-image.html',
  styleUrl: './secure-image.scss'
})
export class SecureImage {

  private imageService = inject(ImageService);

  imageId = input.required<number>();

  alt = input<string>('Image botanique');

  imageUrl = signal<string | null>(null);

  loading = signal<boolean>(true);

  error = signal<boolean>(false);

  constructor() {

    effect(onCleanup => {

      const id = this.imageId();

      let objectUrl: string | null = null;

      this.imageUrl.set(null);
      this.loading.set(true);
      this.error.set(false);

      const subscription = this.imageService
        .getImageContent(id)
        .subscribe({

          next: blob => {

            objectUrl = URL.createObjectURL(blob);

            this.imageUrl.set(objectUrl);
            this.loading.set(false);

          },

          error: () => {

            this.error.set(true);
            this.loading.set(false);

          }

        });

      onCleanup(() => {

        subscription.unsubscribe();

        if (objectUrl) {
          URL.revokeObjectURL(objectUrl);
        }

      });

    });

  }

}
