import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideStar } from '@ng-icons/lucide';
import {
  hotelRatingLabel,
  hotelReviewCountLabel,
} from '../../models/hotel-rating.util';

/** Resumen de calificación compartido entre tarjeta, ficha y reseñas. */
@Component({
  selector: 'app-hotel-rating',
  imports: [NgIcon],
  providers: [provideIcons({ lucideStar })],
  templateUrl: './hotel-rating.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelRatingComponent {
  readonly rating = input<number | null>(null);
  readonly reviewCount = input(0);

  protected readonly ratingLabel = computed(() => hotelRatingLabel(this.rating()));
  protected readonly reviewLabel = computed(() =>
    hotelReviewCountLabel(this.reviewCount()),
  );
}
