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
  lucideStar,
  lucideUtensils,
  lucideWaves,
  lucideWifi,
  lucideWine,
} from '@ng-icons/lucide';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { FavoritesService } from '../../../../../core/favorites/favorites.service';
import {
  HOTEL_PROPERTY_TYPE_OPTIONS,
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
  imports: [RouterLink, HlmButtonImports, NgIcon],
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
      lucideStar,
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
      HOTEL_PROPERTY_TYPE_OPTIONS.find((option) => option.value === this.hotel().propertyType)
        ?.label ?? this.hotel().propertyType,
  );

  protected readonly ratingLabel = computed(() => {
    const rating = this.hotel().rating;
    if (rating === null) {
      return null;
    }
    if (rating >= 4.5) {
      return 'Excepcional';
    }
    if (rating >= 4) {
      return 'Muy bueno';
    }
    if (rating >= 3.5) {
      return 'Bueno';
    }
    if (rating >= 3) {
      return 'Aceptable';
    }
    return 'Regular';
  });

  protected readonly reviewLabel = computed(() => {
    const count = this.hotel().reviewCount;
    return count === 1 ? '1 reseña' : `${count} reseñas`;
  });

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
