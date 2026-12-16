import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideCar,
  lucideCheck,
  lucideCoffee,
  lucideDumbbell,
  lucideHeart,
  lucideMapPin,
  lucidePawPrint,
  lucideSnowflake,
  lucideSparkles,
  lucideUtensils,
  lucideWaves,
  lucideWifi,
  lucideWine,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { FavoritesService } from '../../../../../core/favorites/favorites.service';
import { HotelRatingComponent } from '../../../../hotels/components/hotel-rating/hotel-rating.component';
import {
  HOTEL_ACCOMMODATION_TYPE_OPTIONS,
  type Hotel,
} from '../../../../hotels/models/hotel.model';

const AMENITY_ICONS: Record<string, string> = {
  piscina: 'lucideWaves',
  alberca: 'lucideWaves',
  playa: 'lucideWaves',
  desayuno: 'lucideCoffee',
  cafeteria: 'lucideCoffee',
  'wi-fi': 'lucideWifi',
  wifi: 'lucideWifi',
  internet: 'lucideWifi',
  estacionamiento: 'lucideCar',
  parking: 'lucideCar',
  gimnasio: 'lucideDumbbell',
  restaurante: 'lucideUtensils',
  cocina: 'lucideUtensils',
  bar: 'lucideWine',
  spa: 'lucideSparkles',
  'zona de fogata': 'lucideSparkles',
  'zona infantil': 'lucideSparkles',
  'aire acondicionado': 'lucideSnowflake',
  mascotas: 'lucidePawPrint',
};

@Component({
  selector: 'app-hotel-card',
  imports: [RouterLink, HlmButtonImports, NgIcon, HotelRatingComponent],
  providers: [
    provideIcons({
      lucideCar,
      lucideCheck,
      lucideCoffee,
      lucideDumbbell,
      lucideHeart,
      lucideMapPin,
      lucidePawPrint,
      lucideSnowflake,
      lucideSparkles,
      lucideUtensils,
      lucideWaves,
      lucideWifi,
      lucideWine,
    }),
  ],
  templateUrl: './hotel-card.component.html',
  styleUrl: './hotel-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelCardComponent {
  private readonly favoritesService = inject(FavoritesService);

  readonly hotel = input.required<Hotel>();
  /** Parámetros para abrir la ficha con la búsqueda de disponibilidad prellenada. */
  readonly queryParams = input<Record<string, string> | null>(null);

  protected readonly priceInfo = computed(() => {
    const hotel = this.hotel();
    return hotel.priceFrom !== null && hotel.currency
      ? { amount: hotel.priceFrom, currency: hotel.currency }
      : null;
  });

  protected readonly visibleAmenities = computed(() => this.hotel().amenities.slice(0, 3));
  protected readonly extraAmenities = computed(() =>
    Math.max(0, this.hotel().amenities.length - this.visibleAmenities().length),
  );

  protected readonly propertyTypeLabel = computed(
    () =>
      HOTEL_ACCOMMODATION_TYPE_OPTIONS.find(
        (option) => option.value === this.hotel().accommodationType,
      )?.label ?? this.hotel().accommodationType,
  );

  protected readonly favorite = computed(() =>
    this.favoritesService.favorites().has(this.hotel().id),
  );

  protected toggleFavorite(): void {
    this.favoritesService.toggle(this.hotel().id);
  }

  protected amenityIcon(amenity: string): string {
    const key = amenity
      .trim()
      .toLocaleLowerCase('es')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return AMENITY_ICONS[key] ?? 'lucideCheck';
  }

  protected formatPrice(amount: number, currency: string): string {
    try {
      return new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
      }).format(amount);
    } catch {
      return `${currency} ${amount}`;
    }
  }
}
