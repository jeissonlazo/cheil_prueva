import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { finalize } from 'rxjs';
import { getApiErrorMessage } from '../../../../shared/utils/api-error.util';
import {
  HotelFormComponent,
  type HotelFormValue,
} from '../../components/hotel-form/hotel-form.component';
import { HotelsService } from '../../services/hotels.service';

@Component({
  selector: 'app-hotel-create',
  imports: [RouterLink, HlmAlertImports, HlmButtonImports, HlmCardImports, HotelFormComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="p-4 sm:p-8">
      <div class="mx-auto max-w-3xl space-y-6">
        <header class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-semibold tracking-tight">Crear hotel</h1>
            <p class="text-muted-foreground text-sm">
              Completa la información general y de ubicación del hotel.
            </p>
          </div>
          <a hlmBtn variant="outline" routerLink="/admin/hotels">Volver a hoteles</a>
        </header>

        <section hlmCard>
          <div hlmCardContent>
            @if (errorMessage()) {
              <div hlmAlert variant="destructive" class="mb-4">
                <h2 hlmAlertTitle>No se pudo crear el hotel</h2>
                <p hlmAlertDescription>{{ errorMessage() }}</p>
              </div>
            }

            <app-hotel-form
              submitLabel="Crear hotel"
              [submitting]="submitting()"
              (submitted)="onSubmit($event)"
              (cancelled)="onCancel()"
            />
          </div>
        </section>
      </div>
    </main>
  `,
})
export class HotelCreateComponent {
  private readonly hotelsService = inject(HotelsService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected onSubmit(value: HotelFormValue): void {
    if (this.submitting()) {
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    this.hotelsService
      .create({
        name: value.name,
        description: value.description,
        address: value.address,
        city: value.city,
        country: value.country,
        propertyType: value.propertyType,
        amenities: value.amenities,
        status: value.status,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: () => {
          toast.success('Hotel creado correctamente');
          void this.router.navigate(['/admin/hotels']);
        },
        error: (error: unknown) => {
          this.errorMessage.set(
            getApiErrorMessage(error, 'No se pudo crear el hotel. Inténtalo de nuevo.'),
          );
        },
      });
  }

  protected onCancel(): void {
    void this.router.navigate(['/admin/hotels']);
  }
}
