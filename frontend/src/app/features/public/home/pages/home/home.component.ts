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
import { Router, RouterLink } from '@angular/router';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { finalize, forkJoin } from 'rxjs';
import { getApiErrorMessage } from '../../../../../shared/utils/api-error.util';
import { nextWeekendRange, toApiDate } from '../../../../../shared/utils/date.util';
import { HotelCardComponent } from '../../../hotel-catalog/components/hotel-card/hotel-card.component';
import { HotelSearchBarComponent } from '../../../hotel-catalog/components/hotel-search-bar/hotel-search-bar.component';
import {
  DEFAULT_HOTEL_SEARCH_CRITERIA,
  toHotelSearchQueryParams,
  type HotelSearchCriteria,
} from '../../../hotel-catalog/models/hotel-catalog-filters.model';
import type { Hotel } from '../../../../hotels/models/hotel.model';
import { HotelsService } from '../../../../hotels/services/hotels.service';

function homeSearchCriteria(): HotelSearchCriteria {
  const { checkIn, checkOut } = nextWeekendRange();
  return {
    ...DEFAULT_HOTEL_SEARCH_CRITERIA,
    checkIn: toApiDate(checkIn),
    checkOut: toApiDate(checkOut),
  };
}

@Component({
  selector: 'app-home',
  imports: [
    RouterLink,
    HlmAlertImports,
    HlmButtonImports,
    HlmEmptyImports,
    HlmSkeletonImports,
    HotelSearchBarComponent,
    HotelCardComponent,
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent implements OnInit {
  private readonly hotelsService = inject(HotelsService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly featuredLimit = 6;
  protected readonly skeletonCards = [1, 2, 3, 4, 5, 6];
  protected readonly initialSearchCriteria = homeSearchCriteria();

  protected readonly hotels = signal<Hotel[]>([]);
  protected readonly cities = signal<string[]>([]);
  protected readonly totalHotels = signal(0);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly heroImage = computed(
    () => this.hotels().find((hotel) => hotel.primaryPhotoUrl)?.primaryPhotoUrl ?? null,
  );

  ngOnInit(): void {
    this.load();
  }

  protected reload(): void {
    this.load();
  }

  protected onSearch(criteria: HotelSearchCriteria): void {
    void this.router.navigate(['/hotels'], {
      queryParams: toHotelSearchQueryParams(criteria),
    });
  }

  private load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      hotels: this.hotelsService.list({
        status: 'ACTIVE',
        sortBy: 'createdAt',
        sortOrder: 'desc',
        page: 1,
        limit: this.featuredLimit,
      }),
      cities: this.hotelsService.listCities(),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: ({ hotels, cities }) => {
          this.hotels.set(hotels.items);
          this.totalHotels.set(hotels.pagination.totalItems);
          this.cities.set(cities);
        },
        error: (error: unknown) => {
          this.errorMessage.set(
            getApiErrorMessage(error, 'No se pudieron cargar los hoteles.'),
          );
        },
      });
  }
}
