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
import { finalize } from 'rxjs';
import { getApiErrorMessage } from '../../../../shared/utils/api-error.util';
import type { RoomType } from '../../models/room-type.model';
import type { RoomUnit, RoomUnitStatus } from '../../models/room-unit.model';
import { RoomsService } from '../../services/rooms.service';

export interface RoomUnitFormContext {
  hotelId: string;
  roomTypes: RoomType[];
  roomUnit: RoomUnit | null;
  defaultRoomTypeId?: string;
}

const notBlankValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value: unknown = control.value;
  return typeof value === 'string' && value.trim().length > 0 ? null : { required: true };
};

const floorValidator = Validators.pattern(/^-?\d+$/);

@Component({
  selector: 'app-room-unit-form',
  imports: [
    ReactiveFormsModule,
    HlmAlertImports,
    HlmButtonImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
    HlmSpinnerImports,
  ],
  templateUrl: './room-unit-form.component.html',
  styleUrl: './room-unit-form.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoomUnitFormComponent implements OnInit {
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly roomsService = inject(RoomsService);
  private readonly dialogRef = inject<BrnDialogRef<RoomUnit>>(BrnDialogRef);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly context = injectBrnDialogContext<RoomUnitFormContext>();

  protected readonly editing = this.context.roomUnit !== null;
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.formBuilder.group({
    roomTypeId: ['', [Validators.required]],
    roomNumber: ['', [Validators.required, notBlankValidator, Validators.maxLength(20)]],
    floor: ['', [floorValidator]],
    status: this.formBuilder.control<RoomUnitStatus>('AVAILABLE', Validators.required),
  });

  ngOnInit(): void {
    const roomUnit = this.context.roomUnit;

    if (roomUnit) {
      this.form.patchValue({
        roomTypeId: roomUnit.roomTypeId,
        roomNumber: roomUnit.roomNumber,
        floor: roomUnit.floor === null ? '' : String(roomUnit.floor),
        status: roomUnit.status,
      });
      return;
    }

    const defaultRoomTypeId =
      this.context.defaultRoomTypeId ?? this.context.roomTypes[0]?.id ?? '';
    this.form.patchValue({ roomTypeId: defaultRoomTypeId });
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
    // El input type="number" entrega un number (o null si está vacío), aunque el
    // control se inicialice como texto; admitimos ambos para no romper al guardar.
    const rawFloor: unknown = value.floor;
    const floor =
      typeof rawFloor === 'number' && Number.isFinite(rawFloor)
        ? rawFloor
        : typeof rawFloor === 'string' && rawFloor.trim().length > 0
          ? Number(rawFloor)
          : null;
    const payload = {
      roomTypeId: value.roomTypeId,
      roomNumber: value.roomNumber.trim(),
      floor,
      status: value.status,
    };

    this.saving.set(true);
    this.errorMessage.set(null);

    const request$ = this.context.roomUnit
      ? this.roomsService.updateRoomUnit(this.context.hotelId, this.context.roomUnit.id, payload)
      : this.roomsService.createRoomUnit(this.context.hotelId, payload);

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
            getApiErrorMessage(error, 'No se pudo guardar la habitación.'),
          );
        },
      });
  }

  protected cancel(): void {
    this.dialogRef.close();
  }
}
