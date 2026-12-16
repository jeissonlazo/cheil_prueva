import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmNumberedPagination } from '@spartan-ng/helm/pagination';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { finalize } from 'rxjs';
import { getApiErrorMessage } from '../../../../shared/utils/api-error.util';
import { AdminHotelFiltersComponent } from '../../components/hotel-filters/hotel-filters.component';
import { HotelTableComponent } from '../../components/hotel-table/hotel-table.component';
import type { HotelFilter, HotelFiltersValue } from '../../models/hotel-filter.model';
import type { Hotel, HotelStatus } from '../../models/hotel.model';
import { HotelsService } from '../../services/hotels.service';

@Component({
  selector: 'app-admin-hotels',
  imports: [
    RouterLink,
    HlmAlertImports,
    HlmButtonImports,
    HlmCardImports,
    HlmEmptyImports,
    HlmNumberedPagination,
    HlmSkeletonImports,
    AdminHotelFiltersComponent,
    HotelTableComponent,
  ],
  templateUrl: './admin-hotels.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminHotelsComponent implements OnInit {
  private readonly hotelsService = inject(HotelsService);
  private readonly router = inject(Router);

  protected readonly pageSizes = [10, 20, 50];

  protected readonly hotels = signal<Hotel[]>([]);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly togglingId = signal<string | null>(null);

  protected readonly search = signal('');
  protected readonly status = signal<HotelStatus | ''>('');
  protected readonly page = signal(1);
  protected readonly limit = signal(10);
  protected readonly totalItems = signal(0);

  private requestSequence = 0;

  ngOnInit(): void {
    this.loadHotels();
  }

  protected onFiltersChange(filters: HotelFiltersValue): void {
    this.search.set(filters.search);
    this.status.set(filters.status);
    this.page.set(1);
    this.loadHotels();
  }

  protected onPageChange(page: number): void {
    if (page === this.page()) {
      return;
    }
    this.page.set(page);
    this.loadHotels();
  }

  protected onLimitChange(limit: number): void {
    if (limit === this.limit()) {
      return;
    }
    this.limit.set(limit);
    this.page.set(1);
    this.loadHotels();
  }

  protected retry(): void {
    this.loadHotels();
  }

  protected editHotel(hotel: Hotel): void {
    void this.router.navigate(['/admin/hotels', hotel.id, 'edit']);
  }

  protected toggleStatus(hotel: Hotel): void {
    if (this.togglingId()) {
      return;
    }

    const nextStatus: HotelStatus = hotel.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    this.togglingId.set(hotel.id);

    this.hotelsService
      .updateStatus(hotel.id, nextStatus)
      .pipe(finalize(() => this.togglingId.set(null)))
      .subscribe({
        next: () => {
          toast.success(nextStatus === 'ACTIVE' ? 'Hotel activado' : 'Hotel desactivado');
          this.loadHotels();
        },
        error: (error: unknown) => {
          toast.error(getApiErrorMessage(error, 'No se pudo cambiar el estado del hotel.'));
        },
      });
  }

  protected deleteHotel(hotel: Hotel): void {
    this.hotelsService.delete(hotel.id).subscribe({
      next: () => {
        toast.success('Hotel eliminado');
        if (this.page() > 1 && this.hotels().length === 1) {
          this.page.set(this.page() - 1);
        }
        this.loadHotels();
      },
      error: (error: unknown) => {
        toast.error(getApiErrorMessage(error, 'No se pudo eliminar el hotel.'));
      },
    });
  }

  private buildFilter(): HotelFilter {
    return {
      search: this.search().trim() || undefined,
      status: this.status() || undefined,
      page: this.page(),
      limit: this.limit(),
    };
  }

  private loadHotels(): void {
    const requestId = ++this.requestSequence;
    this.loading.set(true);
    this.errorMessage.set(null);

    this.hotelsService
      .list(this.buildFilter())
      .pipe(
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

          if (
            response.items.length === 0 &&
            response.pagination.totalItems > 0 &&
            this.page() > response.pagination.totalPages
          ) {
            this.page.set(response.pagination.totalPages);
            this.loadHotels();
            return;
          }

          this.hotels.set(response.items);
          this.totalItems.set(response.pagination.totalItems);
        },
        error: (error: unknown) => {
          if (requestId !== this.requestSequence) {
            return;
          }
          this.hotels.set([]);
          this.totalItems.set(0);
          this.errorMessage.set(
            getApiErrorMessage(error, 'No se pudieron cargar los hoteles. Inténtalo de nuevo.'),
          );
        },
      });
  }
}
