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
import { HotelCardComponent } from '../../../hotel-catalog/components/hotel-card/hotel-card.component';
import type { Hotel } from '../../../../hotels/models/hotel.model';
import { HotelsService } from '../../../../hotels/services/hotels.service';
import {
  HomeSearchComponent,
  type HomeSearchValue,
} from '../../components/home-search/home-search.component';

@Component({
  selector: 'app-home',
  imports: [
    RouterLink,
    HlmAlertImports,
    HlmButtonImports,
    HlmEmptyImports,
    HlmSkeletonImports,
    HomeSearchComponent,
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

  protected onSearch(value: HomeSearchValue): void {
    const queryParams: Record<string, string> = {};
    if (value.search) {
      queryParams['search'] = value.search;
    }
    if (value.city) {
      queryParams['city'] = value.city;
    }

    void this.router.navigate(['/hotels'], { queryParams });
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
