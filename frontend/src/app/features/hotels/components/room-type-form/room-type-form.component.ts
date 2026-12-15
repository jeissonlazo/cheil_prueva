import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
  type AbstractControl,
  type ValidationErrors,
  type ValidatorFn,
} from '@angular/forms';
import { BrnDialogRef, injectBrnDialogContext } from '@spartan-ng/brain/dialog';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { finalize } from 'rxjs';
import { getApiErrorMessage } from '../../../../shared/utils/api-error.util';
import type { RoomType, RoomTypeStatus } from '../../models/room-type.model';
import { RoomsService } from '../../services/rooms.service';

export interface RoomTypeFormContext {
  hotelId: string;
  roomType: RoomType | null;
}

const notBlankValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value: unknown = control.value;
  return typeof value === 'string' && value.trim().length > 0 ? null : { required: true };
};

const integerValidator = Validators.pattern(/^\d+$/);
const priceValidator = Validators.pattern(/^\d+(\.\d{1,2})?$/);
const currencyValidator = Validators.pattern(/^[A-Za-z]{3}$/);

@Component({
  selector: 'app-room-type-form',
  imports: [
    ReactiveFormsModule,
    HlmAlertImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
    HlmSpinnerImports,
    HlmTextareaImports,
  ],
  templateUrl: './room-type-form.component.html',
  styleUrl: './room-type-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoomTypeFormComponent implements OnInit {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly roomsService = inject(RoomsService);
  private readonly dialogRef = inject<BrnDialogRef<RoomType>>(BrnDialogRef);
  private readonly context = injectBrnDialogContext<RoomTypeFormContext>();
  private readonly destroyRef = inject(DestroyRef);

  protected readonly editing = this.context.roomType !== null;
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.formBuilder.group({
    name: ['', [Validators.required, notBlankValidator, Validators.maxLength(100)]],
    description: ['', [Validators.maxLength(2000)]],
    capacity: [2, [Validators.required, Validators.min(1), integerValidator]],
    bedConfiguration: ['', [Validators.maxLength(150)]],
    basePrice: [0, [Validators.required, Validators.min(0), priceValidator]],
    currency: ['COP', [Validators.required, currencyValidator]],
    status: this.formBuilder.control<RoomTypeStatus>('ACTIVE', Validators.required),
  });

  ngOnInit(): void {
    const roomType = this.context.roomType;
    if (!roomType) {
      return;
    }

    this.form.patchValue({
      name: roomType.name,
      description: roomType.description ?? '',
      capacity: roomType.capacity,
      bedConfiguration: roomType.bedConfiguration ?? '',
      basePrice: roomType.basePrice,
      currency: roomType.currency,
      status: roomType.status,
    });
  }

  protected submit(): void {
    if (this.saving()) {
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const description = value.description.trim();
    const bedConfiguration = value.bedConfiguration.trim();
    const payload = {
      name: value.name.trim(),
      description: description.length > 0 ? description : null,
      capacity: Number(value.capacity),
      bedConfiguration: bedConfiguration.length > 0 ? bedConfiguration : null,
      basePrice: Number(value.basePrice),
      currency: value.currency.trim().toUpperCase(),
      status: value.status,
    };

    this.saving.set(true);
    this.errorMessage.set(null);

    const request$ = this.context.roomType
      ? this.roomsService.updateRoomType(this.context.hotelId, this.context.roomType.id, payload)
      : this.roomsService.createRoomType(this.context.hotelId, payload);

    request$
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (saved) => {
          this.dialogRef.close(saved);
        },
        error: (error: unknown) => {
          this.errorMessage.set(
            getApiErrorMessage(error, 'No se pudo guardar el tipo de habitación.'),
          );
        },
      });
  }

  protected cancel(): void {
    this.dialogRef.close();
  }
}
