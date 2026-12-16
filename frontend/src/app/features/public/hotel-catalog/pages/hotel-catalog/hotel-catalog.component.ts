import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { finalize } from 'rxjs';
import { getApiErrorMessage } from '../../../../../shared/utils/api-error.util';
import type { Hotel } from '../../../../hotels/models/hotel.model';
import { HotelsService } from '../../../../hotels/services/hotels.service';
import { HotelCardComponent } from '../../components/hotel-card/hotel-card.component';
import {
  HotelFiltersComponent,
} from '../../components/hotel-filters/hotel-filters.component';
import { HotelSearchBarComponent } from '../../components/hotel-search-bar/hotel-search-bar.component';
import {
  DEFAULT_HOTEL_CATALOG_FILTERS,
  HOTEL_CATALOG_SORT_OPTIONS,
  isHotelCatalogSort,
  parseHotelCatalogFilters,
  toHotelCatalogQueryParams,
  toHotelDetailQueryParams,
  toHotelFilter,
  type HotelAdvancedFiltersValue,
  type HotelCatalogFiltersValue,
  type HotelCatalogSort,
  type HotelSearchCriteria,
} from '../../models/hotel-catalog-filters.model';

@Component({
  selector: 'app-hotel-catalog',
  imports: [
    HlmAlertImports,
    HlmButtonImports,
    HlmDialogImports,
    HlmEmptyImports,
    HlmFieldImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
    HotelSearchBarComponent,
    HotelFiltersComponent,
    HotelCardComponent,
  ],
  templateUrl: './hotel-catalog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelCatalogComponent implements OnInit {
  private readonly hotelsService = inject(HotelsService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly pageSize = 9;
  protected readonly skeletonCards = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  protected readonly sortOptions = HOTEL_CATALOG_SORT_OPTIONS;

  protected readonly filters = signal<HotelCatalogFiltersValue>({
    ...DEFAULT_HOTEL_CATALOG_FILTERS,
  });
  protected readonly hotels = signal<Hotel[]>([]);
  protected readonly cities = signal<string[]>([]);
  protected readonly totalItems = signal(0);
  protected readonly totalPages = signal(0);
  protected readonly page = signal(1);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly filtersOpen = signal(false);

  private readonly mobileQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 1023px)')
      : null;
  protected readonly isMobile = signal(this.mobileQuery?.matches ?? false);

  protected readonly detailQueryParams = computed(() =>
    toHotelDetailQueryParams(this.filters()),
  );

  protected readonly searchBarCriteria = computed<HotelSearchCriteria>(() => {
    const filters = this.filters();
    return {
      destination: filters.destination,
      propertyType: filters.accommodationTypes[0] ?? 'HOTEL',
      checkIn: filters.checkIn,
      checkOut: filters.checkOut,
      adults: filters.adults,
      children: filters.children,
      rooms: filters.rooms,
    };
  });

  protected readonly activeFilterCount = computed(() => {
    const filters = this.filters();
    return (
      filters.accommodationTypes.length +
      filters.amenities.length +
      (filters.minPrice !== null || filters.maxPrice !== null ? 1 : 0) +
      (filters.minStarCategory !== null ? 1 : 0) +
      (filters.minGuestScore !== null ? 1 : 0) +
      (filters.minRating !== null || filters.maxRating !== null ? 1 : 0)
    );
  });

  private requestSequence = 0;

  constructor() {
    const query = this.mobileQuery;
    if (query) {
      const onMediaChange = (event: MediaQueryListEvent): void => {
        this.isMobile.set(event.matches);
        if (!event.matches) {
          this.filtersOpen.set(false);
        }
      };
      query.addEventListener('change', onMediaChange);
      this.destroyRef.onDestroy(() => query.removeEventListener('change', onMediaChange));
    }
  }

  ngOnInit(): void {
    const parsed = parseHotelCatalogFilters(this.route.snapshot.queryParamMap);
    this.filters.set(parsed);
    this.page.set(this.parsePage(this.route.snapshot.queryParamMap.get('page')));

    this.loadCities();
    this.loadHotels();
  }

  protected onSearch(criteria: HotelSearchCriteria): void {
    const current = this.filters();
    this.filters.set({
      ...current,
      destination: criteria.destination,
      checkIn: criteria.checkIn,
      checkOut: criteria.checkOut,
      adults: criteria.adults,
      children: criteria.children,
      rooms: criteria.rooms,
    });
    this.applyAndReload();
  }

  protected onFiltersChange(filters: HotelAdvancedFiltersValue): void {
    this.filters.set({ ...this.filters(), ...filters });
    this.applyAndReload();
  }

  /** Limpia todos los criterios del catálogo, preserva el orden y vuelve a página 1. */
  protected onFiltersReset(): void {
    this.filters.set({
      ...DEFAULT_HOTEL_CATALOG_FILTERS,
      sort: this.filters().sort,
    });
    this.applyAndReload();
  }

  protected onSortChange(value: string | null | undefined): void {
    if (!isHotelCatalogSort(value)) {
      return;
    }

    this.filters.set({ ...this.filters(), sort: value });
    this.applyAndReload();
  }

  protected onPageChange(page: number): void {
    if (page === this.page() || page < 1) {
      return;
    }

    this.page.set(page);
    this.updateUrl();
    this.loadHotels();
  }

  protected openFilters(): void {
    this.filtersOpen.set(true);
  }

  protected reload(): void {
    this.loadHotels();
  }

  private applyAndReload(): void {
    this.page.set(1);
    this.updateUrl();
    this.loadHotels();
  }

  private loadCities(): void {
    this.hotelsService
      .listCities()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cities) => {
          this.cities.set(cities);
        },
        error: () => {
          this.cities.set([]);
        },
      });
  }

  private loadHotels(): void {
    const requestId = ++this.requestSequence;
    this.loading.set(true);
    this.errorMessage.set(null);

    this.hotelsService
      .list(toHotelFilter(this.filters(), this.page(), this.pageSize))
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (requestId === this.requestSequence) {
            this.loading.set(false);
          }
        }),
      )
      .subscribe({
        next: (response) => {
          if (requestId !== this.requestSequence) {
            return;
          }

          const lastPage = Math.max(1, response.pagination.totalPages);
          if (this.page() > lastPage) {
            this.page.set(lastPage);
            this.updateUrl();
            this.loadHotels();
            return;
          }

          this.hotels.set(response.items);
          this.totalItems.set(response.pagination.totalItems);
          this.totalPages.set(response.pagination.totalPages);
        },
        error: (error: unknown) => {
          if (requestId !== this.requestSequence) {
            return;
          }
          this.errorMessage.set(
            getApiErrorMessage(error, 'No se pudieron cargar los alojamientos.'),
          );
        },
      });
  }

  private updateUrl(): void {
    const queryParams = toHotelCatalogQueryParams(this.filters());

    if (this.page() > 1) {
      queryParams['page'] = String(this.page());
    }

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      replaceUrl: true,
    });
  }

  private parsePage(value: string | null): number {
    const page = Number(value);
    return Number.isInteger(page) && page > 0 ? page : 1;
  }
}
