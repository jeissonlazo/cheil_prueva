import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { finalize, switchMap } from 'rxjs';
import { getApiErrorMessage } from '../../../../shared/utils/api-error.util';
import {
  HotelFormComponent,
  type HotelFormValue,
} from '../../components/hotel-form/hotel-form.component';
import { HotelPhotoManagerComponent } from '../../components/hotel-photo-manager/hotel-photo-manager.component';
import { HotelRoomsManagerComponent } from '../../components/hotel-rooms-manager/hotel-rooms-manager.component';
import type { HotelAmenityCatalogEntry } from '../../models/hotel-filter-options.model';
import type { Hotel } from '../../models/hotel.model';
import { HotelsService } from '../../services/hotels.service';

@Component({
  selector: 'app-hotel-edit',
  imports: [
    RouterLink,
    HlmAlertImports,
    HlmButtonImports,
    HlmCardImports,
    HlmSkeletonImports,
    HotelFormComponent,
    HotelPhotoManagerComponent,
    HotelRoomsManagerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="p-4 sm:p-8">
      <div class="mx-auto max-w-5xl space-y-6">
        <header class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-semibold tracking-tight">Editar hotel</h1>
            <p class="text-muted-foreground text-sm">Actualiza la información del hotel.</p>
          </div>
          <a hlmBtn variant="outline" routerLink="/admin/hotels">Volver a hoteles</a>
        </header>

        <section hlmCard>
          <div hlmCardContent>
            @if (loading()) {
              <div class="space-y-3" aria-label="Cargando hotel">
                <div hlmSkeleton class="h-10 w-full"></div>
                <div hlmSkeleton class="h-10 w-full"></div>
                <div hlmSkeleton class="h-10 w-full"></div>
              </div>
            } @else if (errorMessage()) {
              <div hlmAlert variant="destructive">
                <h2 hlmAlertTitle>No se pudo cargar el hotel</h2>
                <p hlmAlertDescription>{{ errorMessage() }}</p>
                <div class="mt-3">
                  <button hlmBtn type="button" variant="outline" size="sm" (click)="reload()">
                    Reintentar
                  </button>
                </div>
              </div>
            } @else if (hotel(); as currentHotel) {
              @if (submitError()) {
                <div hlmAlert variant="destructive" class="mb-4">
                  <h2 hlmAlertTitle>No se pudo actualizar el hotel</h2>
                  <p hlmAlertDescription>{{ submitError() }}</p>
                </div>
              }
              @if (catalogError()) {
                <div hlmAlert variant="destructive" class="mb-4">
                  <h2 hlmAlertTitle>No se pudieron cargar los servicios</h2>
                  <p hlmAlertDescription>{{ catalogError() }}</p>
                  <div class="mt-3">
                    <button hlmBtn type="button" variant="outline" size="sm" (click)="retryCatalog()">
                      Reintentar
                    </button>
                  </div>
                </div>
              }

              <app-hotel-form
                [hotel]="currentHotel"
                [amenityCatalog]="amenityCatalog()"
                submitLabel="Guardar cambios"
                [submitting]="submitting()"
                (submitted)="onSubmit($event)"
                (cancelled)="onCancel()"
              />
            }
          </div>
        </section>

        @if (hotel(); as currentHotel) {
          <app-hotel-photo-manager [hotelId]="currentHotel.id" />
          <app-hotel-rooms-manager [hotelId]="currentHotel.id" />
        }
      </div>
    </main>
  `,
})
export class HotelEditComponent implements OnInit {
  private readonly hotelsService = inject(HotelsService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  private readonly hotelId = this.route.snapshot.paramMap.get('id') ?? '';

  protected readonly hotel = signal<Hotel | null>(null);
  protected readonly amenityCatalog = signal<HotelAmenityCatalogEntry[]>([]);
  protected readonly catalogError = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<string | null>(null);

  ngOnInit(): void {
    if (!this.hotelId) {
      this.loading.set(false);
      this.errorMessage.set('No se indicó el hotel a editar.');
      return;
    }
    this.loadHotel();
    this.loadAmenityCatalog();
  }

  protected retryCatalog(): void {
    this.loadAmenityCatalog();
  }

  protected reload(): void {
    if (this.hotelId) {
      this.loadHotel();
    }
  }

  protected onSubmit(value: HotelFormValue): void {
    if (this.submitting()) {
      return;
    }

    const current = this.hotel();
    if (!current) {
      return;
    }

    this.submitting.set(true);
    this.submitError.set(null);

    const update$ = this.hotelsService.update(this.hotelId, {
      name: value.name,
      description: value.description,
      address: value.address,
      city: value.city,
      country: value.country,
      accommodationType: value.accommodationType,
      starCategory: value.starCategory,
      amenityCodes: value.amenityCodes,
    });

    const request$ =
      value.status !== current.status
        ? update$.pipe(switchMap(() => this.hotelsService.updateStatus(this.hotelId, value.status)))
        : update$;

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: () => {
          toast.success('Hotel actualizado correctamente');
          void this.router.navigate(['/admin/hotels']);
        },
        error: (error: unknown) => {
          this.submitError.set(
            getApiErrorMessage(error, 'No se pudo actualizar el hotel. Inténtalo de nuevo.'),
          );
        },
      });
  }

  protected onCancel(): void {
    void this.router.navigate(['/admin/hotels']);
  }

  private loadAmenityCatalog(): void {
    this.catalogError.set(null);
    this.hotelsService
      .getAmenityCatalog()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (catalog) => {
          this.amenityCatalog.set(catalog);
        },
        error: (error: unknown) => {
          this.catalogError.set(
            getApiErrorMessage(error, 'No se pudieron cargar los servicios del catálogo.'),
          );
        },
      });
  }

  private loadHotel(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.hotelsService
      .getById(this.hotelId)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (hotel) => this.hotel.set(hotel),
        error: (error: unknown) => {
          this.errorMessage.set(
            getApiErrorMessage(error, 'No se pudo cargar el hotel. Inténtalo de nuevo.'),
          );
        },
      });
  }
}
