import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  type AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  type ValidationErrors,
  Validators,
} from '@angular/forms';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { finalize } from 'rxjs';
import { getApiErrorMessage } from '../../../../../shared/utils/api-error.util';
import type { RoomAvailabilityResponse } from '../../../../hotels/models/room-availability.model';
import { RoomsService } from '../../../../hotels/services/rooms.service';

function dateRangeValidator(control: AbstractControl): ValidationErrors | null {
  const checkIn = control.get('checkIn')?.value as string | undefined;
  const checkOut = control.get('checkOut')?.value as string | undefined;

  if (!checkIn || !checkOut) {
    return null;
  }

  return checkIn < checkOut ? null : { dateRange: true };
}

@Component({
  selector: 'app-availability-search',
  imports: [
    ReactiveFormsModule,
    HlmAlertImports,
    HlmBadgeImports,
    HlmButtonImports,
    HlmEmptyImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSpinnerImports,
    HlmTableImports,
  ],
  templateUrl: './availability-search.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvailabilitySearchComponent {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly roomsService = inject(RoomsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly hotelId = input.required<string>();

  protected readonly availabilityForm = this.formBuilder.group(
    {
      checkIn: ['', Validators.required],
      checkOut: ['', Validators.required],
      guests: [2, [Validators.required, Validators.min(1)]],
    },
    { validators: dateRangeValidator },
  );

  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly result = signal<RoomAvailabilityResponse | null>(null);

  protected checkAvailability(): void {
    if (this.loading()) {
      return;
    }

    if (this.availabilityForm.invalid) {
      this.availabilityForm.markAllAsTouched();
      return;
    }

    const value = this.availabilityForm.getRawValue();
    this.loading.set(true);
    this.errorMessage.set(null);
    this.result.set(null);

    this.roomsService
      .getAvailability(this.hotelId(), {
        checkIn: value.checkIn,
        checkOut: value.checkOut,
        guests: Number(value.guests),
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (response) => {
          this.result.set(response);
        },
        error: (error: unknown) => {
          this.errorMessage.set(
            getApiErrorMessage(error, 'No se pudo consultar la disponibilidad.'),
          );
        },
      });
  }

  protected formatPrice(price: number, currency: string): string {
    try {
      return new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency,
        maximumFractionDigits: 0,
      }).format(price);
    } catch {
      return `${currency} ${price}`;
    }
  }
}
