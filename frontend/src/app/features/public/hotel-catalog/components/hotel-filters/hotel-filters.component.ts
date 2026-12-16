import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { finalize } from 'rxjs';
import { getApiErrorMessage } from '../../../../../shared/utils/api-error.util';
import {
  HOTEL_ACCOMMODATION_TYPE_OPTIONS,
  type HotelAccommodationType,
} from '../../../../hotels/models/hotel.model';
import type {
  HotelFilterAmenityOption,
  HotelFilterOptions,
} from '../../../../hotels/models/hotel-filter-options.model';
import { HotelsService } from '../../../../hotels/services/hotels.service';
import type {
  HotelAdvancedFiltersValue,
  HotelCatalogFiltersValue,
} from '../../models/hotel-catalog-filters.model';

/** Orden visual del panel, alineado con la referencia de producto. */
const FILTER_TYPE_ORDER: HotelAccommodationType[] = [
  'HOTEL',
  'APARTMENT',
  'HOSTEL',
  'RESORT',
];

const AMENITY_FILTER_LABELS: Record<string, string> = {
  WIFI: 'Wi-Fi gratis',
  POOL: 'Piscina',
  BREAKFAST: 'Desayuno incluido',
  PARKING: 'Parqueadero',
  AIR_CONDITIONING: 'Aire acondicionado',
};

interface PriceRange {
  min: number;
  max: number;
  available: boolean;
}

function checked(event: Event): boolean {
  return (event.target as HTMLInputElement).checked;
}

function numberFromEvent(event: Event): number | null {
  const raw = (event.target as HTMLInputElement).value;
  if (raw.trim() === '') {
    return null;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

@Component({
  selector: 'app-hotel-filters',
  imports: [
    HlmAlertImports,
    HlmButtonImports,
    HlmEmptyImports,
    HlmInputImports,
    HlmSkeletonImports,
  ],
  templateUrl: './hotel-filters.component.html',
  styleUrl: './hotel-filters.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelFiltersComponent {
  private readonly hotelsService = inject(HotelsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly filters = input.required<HotelCatalogFiltersValue>();
  /** Evita ids duplicados cuando el panel vive en el sidebar o en el modal. */
  readonly idPrefix = input('hotel-filters');

  readonly filtersChange = output<HotelAdvancedFiltersValue>();
  readonly resetRequested = output<void>();

  protected readonly options = signal<HotelFilterOptions | null>(null);
  protected readonly optionsLoading = signal(true);
  protected readonly optionsError = signal<string | null>(null);

  protected readonly accommodationTypes = signal<HotelAccommodationType[]>([]);
  protected readonly selectedAmenities = signal<string[]>([]);
  protected readonly minStarCategory = signal<number | null>(null);
  protected readonly minGuestScore = signal<number | null>(null);
  protected readonly lowPrice = signal(0);
  protected readonly highPrice = signal(0);

  protected readonly priceRange = computed<PriceRange>(() => {
    const range = this.options()?.priceRange;
    if (!range || range.minPrice === null || range.maxPrice === null) {
      return { min: 0, max: 0, available: false };
    }
    return {
      min: Math.floor(range.minPrice),
      max: Math.ceil(range.maxPrice),
      available: range.maxPrice >= range.minPrice,
    };
  });

  protected readonly priceStep = computed(() => {
    const { min, max, available } = this.priceRange();
    if (!available) {
      return 1;
    }
    // Los precios del catálogo se expresan en COP enteros.
    return max - min >= 1000 ? 1000 : 1;
  });

  protected readonly lowPercent = computed(() => this.pricePercent(this.lowPrice()));
  protected readonly highPercent = computed(() => this.pricePercent(this.highPrice()));

  protected readonly typeOptions = computed(() => {
    const available = this.options()?.accommodationTypes ?? [];
    return FILTER_TYPE_ORDER.filter((value) => available.includes(value)).map(
      (value) =>
        HOTEL_ACCOMMODATION_TYPE_OPTIONS.find((option) => option.value === value) ?? {
          value,
          label: value,
          pluralLabel: value,
        },
    );
  });

  protected readonly starCategories = computed(
    () => this.options()?.starCategories ?? [],
  );
  protected readonly guestScoreThresholds = computed(
    () => this.options()?.guestScoreThresholds ?? [],
  );
  protected readonly amenities = computed(() => this.options()?.amenities ?? []);

  protected readonly noOptions = computed(() => {
    const options = this.options();
    if (!options) {
      return false;
    }
    return (
      !this.priceRange().available &&
      options.amenities.length === 0 &&
      options.accommodationTypes.length === 0 &&
      options.starCategories.length === 0 &&
      options.guestScoreThresholds.length === 0
    );
  });

  constructor() {
    this.loadOptions();

    effect(() => {
      const value = this.filters();
      const range = this.priceRange();
      this.accommodationTypes.set([...value.accommodationTypes]);
      this.selectedAmenities.set([...value.amenities]);
      this.minStarCategory.set(value.minStarCategory);
      this.minGuestScore.set(value.minGuestScore);

      const min = value.minPrice ?? range.min;
      const max = value.maxPrice ?? range.max;
      const low = range.available ? Math.min(Math.max(min, range.min), range.max) : min;
      const high = range.available ? Math.min(Math.max(max, low), range.max) : max;
      this.lowPrice.set(low);
      this.highPrice.set(high);
    });
  }

  protected loadOptions(): void {
    this.optionsLoading.set(true);
    this.optionsError.set(null);

    this.hotelsService
      .getFilterOptions()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.optionsLoading.set(false)),
      )
      .subscribe({
        next: (options) => {
          this.options.set(options);
        },
        error: (error: unknown) => {
          this.options.set(null);
          this.optionsError.set(
            getApiErrorMessage(error, 'No se pudieron cargar las opciones de filtro.'),
          );
        },
      });
  }

  protected reset(): void {
    this.resetRequested.emit();
  }

  protected isTypeSelected(type: HotelAccommodationType): boolean {
    return this.accommodationTypes().includes(type);
  }

  protected toggleType(type: HotelAccommodationType, event: Event): void {
    const selected = new Set(this.accommodationTypes());
    if (checked(event)) {
      selected.add(type);
    } else {
      selected.delete(type);
    }
    this.accommodationTypes.set(FILTER_TYPE_ORDER.filter((value) => selected.has(value)));
    this.emitAdvanced();
  }

  protected isAmenitySelected(code: string): boolean {
    return this.selectedAmenities().includes(code);
  }

  protected toggleAmenity(code: string, event: Event): void {
    const selected = new Set(this.selectedAmenities());
    if (checked(event)) {
      selected.add(code);
    } else {
      selected.delete(code);
    }
    this.selectedAmenities.set(
      this.amenities()
        .map((amenity) => amenity.code)
        .filter((value) => selected.has(value)),
    );
    this.emitAdvanced();
  }

  protected selectStarCategory(category: number): void {
    this.minStarCategory.set(this.minStarCategory() === category ? null : category);
    this.emitAdvanced();
  }

  protected selectGuestScore(score: number): void {
    this.minGuestScore.set(this.minGuestScore() === score ? null : score);
    this.emitAdvanced();
  }

  protected onLowSliderInput(event: Event): void {
    const value = numberFromEvent(event);
    if (value !== null) {
      this.lowPrice.set(Math.min(value, this.highPrice()));
    }
  }

  protected onHighSliderInput(event: Event): void {
    const value = numberFromEvent(event);
    if (value !== null) {
      this.highPrice.set(Math.max(value, this.lowPrice()));
    }
  }

  protected onPriceCommit(): void {
    this.emitAdvanced();
  }

  protected onMinPriceInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = numberFromEvent(event);
    const range = this.priceRange();
    if (value === null || !range.available) {
      input.value = String(this.lowPrice());
      return;
    }
    const low = Math.min(Math.max(Math.round(value), range.min), this.highPrice());
    this.lowPrice.set(low);
    input.value = String(low);
    this.emitAdvanced();
  }

  protected onMaxPriceInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = numberFromEvent(event);
    const range = this.priceRange();
    if (value === null || !range.available) {
      input.value = String(this.highPrice());
      return;
    }
    const high = Math.max(Math.min(Math.round(value), range.max), this.lowPrice());
    this.highPrice.set(high);
    input.value = String(high);
    this.emitAdvanced();
  }

  protected starCategoryLabel(category: number): string {
    return category === 5 ? '5 estrellas' : `${category} estrellas o más`;
  }

  protected guestScoreLabel(score: number): string {
    return `${score} o más`;
  }

  protected amenityLabel(amenity: HotelFilterAmenityOption): string {
    return AMENITY_FILTER_LABELS[amenity.code] ?? amenity.name;
  }

  protected formatCurrency(value: number): string {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(value);
  }

  private emitAdvanced(): void {
    const range = this.priceRange();
    // Si el rango aún no está disponible, conservar los límites legados de la URL.
    const minPrice = range.available
      ? this.lowPrice() > range.min
        ? this.lowPrice()
        : null
      : this.filters().minPrice;
    const maxPrice = range.available
      ? this.highPrice() < range.max
        ? this.highPrice()
        : null
      : this.filters().maxPrice;

    this.filtersChange.emit({
      accommodationTypes: [...this.accommodationTypes()],
      amenities: [...this.selectedAmenities()],
      minStarCategory: this.minStarCategory(),
      minGuestScore: this.minGuestScore(),
      minPrice,
      maxPrice,
    });
  }

  private pricePercent(value: number): number {
    const { min, max, available } = this.priceRange();
    if (!available || max === min) {
      return 0;
    }
    return Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  }
}
