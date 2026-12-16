import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDatePickerImports,provideHlmDatePickerConfig } from '@spartan-ng/helm/date-picker';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { finalize } from 'rxjs';
import { getApiErrorMessage } from '../../../../../shared/utils/api-error.util';
import {
  addDays,
  formatDateDisplay,
  parseApiDate,
  startOfToday,
  toApiDate,
} from '../../../../../shared/utils/date.util';
import { dateRangeValidator } from '../../../../../shared/validators/form-validators';
import type {
  RoomAvailabilityQuery,
  RoomAvailabilityResponse,
} from '../../../../hotels/models/room-availability.model';
import { RoomsService } from '../../../../hotels/services/rooms.service';

@Component({
  selector: 'app-availability-search',
  imports: [
    ReactiveFormsModule,
    HlmAlertImports,
    HlmBadgeImports,
    HlmButtonImports,
    HlmDatePickerImports,
    HlmEmptyImports,
    HlmFieldImports,
    HlmInputImports,
    HlmSpinnerImports,
    HlmTableImports,
  ],
  providers: [
	],
  templateUrl: './availability-search.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvailabilitySearchComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly roomsService = inject(RoomsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly hotelId = input.required<string>();
  /** Búsqueda previa del catálogo; si existe, prellena el formulario y consulta. */
  readonly initialQuery = input<RoomAvailabilityQuery | null>(null);

  protected readonly availabilityForm = this.formBuilder.group(
    {
      checkIn: this.formBuilder.control<Date | null>(null, [Validators.required]),
      checkOut: this.formBuilder.control<Date | null>(null, [Validators.required]),
      guests: this.formBuilder.control(2, [Validators.required, Validators.min(1)]),
      rooms: this.formBuilder.control(1, [Validators.required, Validators.min(1)]),
    },
    { validators: dateRangeValidator },
  );

  /** La entrada no puede ser anterior a hoy. */
  protected readonly minCheckInDate = startOfToday();

  protected readonly formatDate = formatDateDisplay;

  private readonly selectedCheckIn = toSignal(this.availabilityForm.controls.checkIn.valueChanges, {
    initialValue: null,
  });

  /** La salida debe ser al menos el día siguiente a la entrada. */
  protected readonly minCheckOutDate = computed(() => {
    const checkIn = this.selectedCheckIn();
    return checkIn ? addDays(checkIn, 1) : undefined;
  });

  protected readonly loading = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly result = signal<RoomAvailabilityResponse | null>(null);

  ngOnInit(): void {
    const initial = this.initialQuery();
    if (!initial) {
      return;
    }

    const checkIn = parseApiDate(initial.checkIn);
    const checkOut = parseApiDate(initial.checkOut);
    if (!checkIn || !checkOut) {
      return;
    }

    this.availabilityForm.patchValue({
      checkIn,
      checkOut,
      guests: initial.guests,
      rooms: initial.rooms ?? 1,
    });
    this.checkAvailability();
  }

  protected checkAvailability(): void {
    if (this.loading()) {
      return;
    }

    if (this.availabilityForm.invalid) {
      this.availabilityForm.markAllAsTouched();
      return;
    }

    const value = this.availabilityForm.getRawValue();
    if (!value.checkIn || !value.checkOut) {
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    this.result.set(null);

    this.roomsService
      .getAvailability(this.hotelId(), {
        checkIn: toApiDate(value.checkIn),
        checkOut: toApiDate(value.checkOut),
        guests: Number(value.guests),
        rooms: Number(value.rooms),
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
