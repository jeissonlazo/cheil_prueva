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
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { finalize } from 'rxjs';
import { getApiErrorMessage } from '../../../../../shared/utils/api-error.util';
import type { Hotel } from '../../../../hotels/models/hotel.model';
import { HotelsService } from '../../../../hotels/services/hotels.service';
import { HotelCardComponent } from '../../components/hotel-card/hotel-card.component';
import { HotelSearchBarComponent } from '../../components/hotel-search-bar/hotel-search-bar.component';
import {
  DEFAULT_HOTEL_CATALOG_FILTERS,
  HOTEL_CATALOG_SORT_OPTIONS,
  HOTEL_RATING_FILTER_OPTIONS,
  isHotelCatalogSort,
  parseHotelCatalogFilters,
  parseHotelRatingFilterValue,
  toHotelCatalogQueryParams,
  toHotelDetailQueryParams,
  toHotelFilter,
  type HotelCatalogFiltersValue,
  type HotelCatalogSort,
  type HotelSearchCriteria,
} from '../../models/hotel-catalog-filters.model';

@Component({
  selector: 'app-hotel-catalog',
  imports: [
    HlmAlertImports,
    HlmButtonImports,
    HlmEmptyImports,
    HlmFieldImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
    HotelSearchBarComponent,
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
  protected readonly ratingFilterOptions = HOTEL_RATING_FILTER_OPTIONS;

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

  protected readonly detailQueryParams = computed(() =>
    toHotelDetailQueryParams(this.filters()),
  );

  private requestSequence = 0;

  ngOnInit(): void {
    const parsed = parseHotelCatalogFilters(this.route.snapshot.queryParamMap);
    this.filters.set({
      ...parsed.criteria,
      sort: parsed.sort,
      minRating: parsed.minRating,
      maxRating: parsed.maxRating,
    });
    this.page.set(this.parsePage(this.route.snapshot.queryParamMap.get('page')));

    this.loadCities();
    this.loadHotels();
  }

  protected onSearch(criteria: HotelSearchCriteria): void {
    const current = this.filters();
    this.filters.set({
      ...criteria,
      sort: current.sort,
      minRating: current.minRating,
      maxRating: current.maxRating,
    });
    this.page.set(1);
    this.updateUrl();
    this.loadHotels();
  }

  protected onSortChange(value: string | null | undefined): void {
    if (!isHotelCatalogSort(value)) {
      return;
    }

    this.filters.set({ ...this.filters(), sort: value });
    this.page.set(1);
    this.updateUrl();
    this.loadHotels();
  }

  protected onMinRatingChange(value: string | null | undefined): void {
    const minRating = parseHotelRatingFilterValue(value);
    const current = this.filters();
    const maxRating =
      minRating !== null && current.maxRating !== null && current.maxRating < minRating
        ? null
        : current.maxRating;

    this.filters.set({ ...current, minRating, maxRating });
    this.page.set(1);
    this.updateUrl();
    this.loadHotels();
  }

  protected onMaxRatingChange(value: string | null | undefined): void {
    const maxRating = parseHotelRatingFilterValue(value);
    const current = this.filters();
    const minRating =
      maxRating !== null && current.minRating !== null && current.minRating > maxRating
        ? null
        : current.minRating;

    this.filters.set({ ...current, minRating, maxRating });
    this.page.set(1);
    this.updateUrl();
    this.loadHotels();
  }

  protected toRatingSelectValue(value: number | null): string {
    return value === null ? '' : String(value);
  }

  protected onPageChange(page: number): void {
    if (page === this.page() || page < 1) {
      return;
    }

    this.page.set(page);
    this.updateUrl();
    this.loadHotels();
  }

  protected reload(): void {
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
