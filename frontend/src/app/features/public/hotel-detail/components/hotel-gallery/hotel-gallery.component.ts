import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
} from '@angular/core';
import type { HotelPhoto } from '../../../../hotels/models/hotel-photo.model';

@Component({
  selector: 'app-hotel-gallery',
  templateUrl: './hotel-gallery.component.html',
  styleUrl: './hotel-gallery.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelGalleryComponent {
  readonly photos = input<HotelPhoto[]>([]);

  protected readonly selectedIndex = signal(0);
  protected readonly orderedPhotos = computed(() =>
    [...this.photos()].sort(
      (a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder,
    ),
  );
  protected readonly selectedPhoto = computed(
    () => this.orderedPhotos()[this.selectedIndex()] ?? this.orderedPhotos()[0] ?? null,
  );

  protected select(index: number): void {
    this.selectedIndex.set(index);
  }
}
