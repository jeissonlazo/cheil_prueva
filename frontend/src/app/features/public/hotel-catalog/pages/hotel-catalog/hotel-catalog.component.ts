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
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { finalize } from 'rxjs';
import { getApiErrorMessage } from '../../../../../shared/utils/api-error.util';
import type { Hotel } from '../../../../hotels/models/hotel.model';
import { HotelsService } from '../../../../hotels/services/hotels.service';
import { HotelCardComponent } from '../../components/hotel-card/hotel-card.component';
import { HotelCatalogFiltersComponent } from '../../components/hotel-catalog-filters/hotel-catalog-filters.component';
import {
  DEFAULT_HOTEL_CATALOG_FILTERS,
  isHotelCatalogSort,
  toHotelFilter,
  type HotelCatalogFiltersValue,
  type HotelCatalogSort,
} from '../../models/hotel-catalog-filters.model';

@Component({
  selector: 'app-hotel-catalog',
  imports: [
    HlmAlertImports,
    HlmButtonImports,
    HlmEmptyImports,
    HlmSkeletonImports,
    HotelCatalogFiltersComponent,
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

  protected readonly filters = signal<HotelCatalogFiltersValue>({
    ...DEFAULT_HOTEL_CATALOG_FILTERS,
  });
  protected readonly hotels = signal<Hotel[]>([]);
  protected readonly cities = signal<string[]>([]);
  protected readonly citiesLoaded = signal(false);
  protected readonly totalItems = signal(0);
  protected readonly totalPages = signal(0);
  protected readonly page = signal(1);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly hasActiveFilters = computed(() => {
    const filters = this.filters();
    return (
      filters.search.trim().length > 0 ||
      filters.city.length > 0 ||
      filters.sort !== 'name_asc'
    );
  });

  private requestSequence = 0;

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const sortParam = params.get('sort');
    const sort: HotelCatalogSort = isHotelCatalogSort(sortParam)
      ? sortParam
      : 'name_asc';

    this.filters.set({
      search: params.get('search')?.trim() ?? '',
      city: params.get('city')?.trim() ?? '',
      sort,
    });
    this.page.set(this.parsePage(params.get('page')));

    this.loadCities();
    this.loadHotels();
  }

  protected onFiltersChange(filters: HotelCatalogFiltersValue): void {
    this.filters.set(filters);
    this.page.set(1);
    this.updateUrl();
    this.loadHotels();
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
    if (!this.citiesLoaded()) {
      this.loadCities();
    }
    this.loadHotels();
  }

  private loadCities(): void {
    this.hotelsService
      .listCities()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (cities) => {
          this.cities.set(cities);
          this.citiesLoaded.set(true);
        },
        error: () => {
          this.cities.set([]);
          this.citiesLoaded.set(true);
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
            getApiErrorMessage(error, 'No se pudieron cargar los hoteles.'),
          );
        },
      });
  }

  private updateUrl(): void {
    const filters = this.filters();

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        search: filters.search || null,
        city: filters.city || null,
        sort: filters.sort !== 'name_asc' ? filters.sort : null,
        page: this.page() > 1 ? this.page() : null,
      },
      replaceUrl: true,
    });
  }

  private parsePage(value: string | null): number {
    const page = Number(value);
    return Number.isInteger(page) && page > 0 ? page : 1;
  }
}
