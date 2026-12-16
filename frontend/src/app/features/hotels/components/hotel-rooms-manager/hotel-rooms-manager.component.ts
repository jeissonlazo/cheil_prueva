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
import { BrnDialogClose } from '@spartan-ng/brain/dialog';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmAlertImports } from '@spartan-ng/helm/alert';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmDatePickerImports } from '@spartan-ng/helm/date-picker';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { finalize, forkJoin } from 'rxjs';
import { getApiErrorMessage } from '../../../../shared/utils/api-error.util';
import {
  addDays,
  formatDateDisplay,
  startOfToday,
  toApiDate,
} from '../../../../shared/utils/date.util';
import { dateRangeValidator } from '../../../../shared/validators/form-validators';
import type {
  RoomAvailabilityQuery,
  RoomAvailabilityResponse,
} from '../../models/room-availability.model';
import type { RoomType, RoomTypeStatus } from '../../models/room-type.model';
import type { RoomUnit, RoomUnitStatus } from '../../models/room-unit.model';
import { RoomsService } from '../../services/rooms.service';
import {
  RoomTypeFormComponent,
  type RoomTypeFormContext,
} from '../room-type-form/room-type-form.component';
import {
  RoomUnitFormComponent,
  type RoomUnitFormContext,
} from '../room-unit-form/room-unit-form.component';

type RoomsTab = 'types' | 'units' | 'availability';

function sortRoomTypes(types: RoomType[]): RoomType[] {
  return [...types].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
}

function sortRoomUnits(units: RoomUnit[]): RoomUnit[] {
  return [...units].sort((a, b) => {
    if (a.floor === null && b.floor !== null) {
      return 1;
    }
    if (a.floor !== null && b.floor === null) {
      return -1;
    }
    if (a.floor !== null && b.floor !== null && a.floor !== b.floor) {
      return a.floor - b.floor;
    }
    return a.roomNumber.localeCompare(b.roomNumber, 'es', { numeric: true });
  });
}

@Component({
  selector: 'app-hotel-rooms-manager',
  imports: [
    ReactiveFormsModule,
    BrnDialogClose,
    HlmAlertImports,
    HlmAlertDialogImports,
    HlmBadgeImports,
    HlmButtonImports,
    HlmCardImports,
    HlmDatePickerImports,
    HlmEmptyImports,
    HlmFieldImports,
    HlmInputImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
    HlmSpinnerImports,
  ],
  templateUrl: './hotel-rooms-manager.component.html',
  styleUrl: './hotel-rooms-manager.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HotelRoomsManagerComponent implements OnInit {
  private readonly roomsService = inject(RoomsService);
  private readonly dialog = inject(HlmDialogService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formBuilder = inject(FormBuilder);

  readonly hotelId = input.required<string>();

  protected readonly skeletonCards = [1, 2, 3, 4];
  protected readonly skeletonRows = [1, 2, 3];

  protected readonly activeTab = signal<RoomsTab>('types');
  protected readonly roomTypes = signal<RoomType[]>([]);
  protected readonly units = signal<RoomUnit[]>([]);
  protected readonly loading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly typeSearch = signal('');
  protected readonly unitSearch = signal('');
  protected readonly unitTypeFilter = signal('ALL');
  protected readonly unitStatusFilter = signal<RoomUnitStatus | 'ALL'>('ALL');

  protected readonly unitStatusFilters: ReadonlyArray<{
    value: RoomUnitStatus | 'ALL';
    label: string;
  }> = [
    { value: 'ALL', label: 'Todas' },
    { value: 'AVAILABLE', label: 'Disponibles' },
    { value: 'MAINTENANCE', label: 'Mantenimiento' },
    { value: 'INACTIVE', label: 'Inactivas' },
  ];

  protected readonly unitStatusLabels: Record<RoomUnitStatus, string> = {
    AVAILABLE: 'Disponible',
    MAINTENANCE: 'Mantenimiento',
    INACTIVE: 'Inactiva',
  };

  protected readonly typeStatusLabels: Record<RoomTypeStatus, string> = {
    ACTIVE: 'Activo',
    INACTIVE: 'Inactivo',
  };

  protected readonly availabilityForm = this.formBuilder.group(
    {
      checkIn: this.formBuilder.control<Date | null>(null, [Validators.required]),
      checkOut: this.formBuilder.control<Date | null>(null, [Validators.required]),
      guests: [2, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]],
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

  protected readonly availabilityLoading = signal(false);
  protected readonly availabilityError = signal<string | null>(null);
  protected readonly availabilityResult = signal<RoomAvailabilityResponse | null>(null);

  protected readonly activeTypeCount = computed(
    () => this.roomTypes().filter((type) => type.status === 'ACTIVE').length,
  );
  protected readonly totalUnitCount = computed(() => this.units().length);
  protected readonly availableUnitCount = computed(
    () => this.units().filter((unit) => unit.status === 'AVAILABLE').length,
  );
  protected readonly maintenanceUnitCount = computed(
    () => this.units().filter((unit) => unit.status === 'MAINTENANCE').length,
  );

  protected readonly filteredTypes = computed(() => {
    const term = this.typeSearch().trim().toLowerCase();
    if (!term) {
      return this.roomTypes();
    }

    return this.roomTypes().filter(
      (type) =>
        type.name.toLowerCase().includes(term) ||
        (type.description ?? '').toLowerCase().includes(term),
    );
  });

  protected readonly filteredUnits = computed(() => {
    const term = this.unitSearch().trim().toLowerCase();
    const typeFilter = this.unitTypeFilter();
    const statusFilter = this.unitStatusFilter();
    const typeNames = new Map(this.roomTypes().map((type) => [type.id, type.name.toLowerCase()]));

    return this.units().filter((unit) => {
      if (typeFilter !== 'ALL' && unit.roomTypeId !== typeFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && unit.status !== statusFilter) {
        return false;
      }
      if (term) {
        const typeName = typeNames.get(unit.roomTypeId) ?? unit.roomTypeName.toLowerCase();
        if (!unit.roomNumber.toLowerCase().includes(term) && !typeName.includes(term)) {
          return false;
        }
      }
      return true;
    });
  });

  ngOnInit(): void {
    this.loadRooms();
  }

  protected reload(): void {
    this.loadRooms();
  }

  protected selectTab(tab: RoomsTab): void {
    this.activeTab.set(tab);
  }

  protected onTypeSearch(event: Event): void {
    this.typeSearch.set((event.target as HTMLInputElement).value);
  }

  protected onUnitSearch(event: Event): void {
    this.unitSearch.set((event.target as HTMLInputElement).value);
  }

  protected onUnitTypeFilterChange(value: string | null | undefined): void {
    this.unitTypeFilter.set(value && value.length > 0 ? value : 'ALL');
  }

  protected clearTypeSearch(): void {
    this.typeSearch.set('');
  }

  protected clearUnitFilters(): void {
    this.unitSearch.set('');
    this.unitTypeFilter.set('ALL');
    this.unitStatusFilter.set('ALL');
  }

  protected roomTypeName(roomTypeId: string): string {
    return this.roomTypes().find((type) => type.id === roomTypeId)?.name ?? 'Tipo no disponible';
  }

  protected typeUnitCount(roomTypeId: string): number {
    return this.units().filter((unit) => unit.roomTypeId === roomTypeId).length;
  }

  protected formatPrice(amount: number, currency: string): string {
    try {
      return new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency,
        maximumFractionDigits: currency === 'COP' ? 0 : 2,
      }).format(amount);
    } catch {
      return `${amount} ${currency}`;
    }
  }

  protected openCreateType(): void {
    this.openTypeForm(null);
  }

  protected openEditType(roomType: RoomType): void {
    this.openTypeForm(roomType);
  }

  protected openCreateUnit(defaultRoomTypeId?: string): void {
    if (this.roomTypes().length === 0) {
      toast.error('Primero crea un tipo de habitación.');
      return;
    }
    this.openUnitForm(null, defaultRoomTypeId);
  }

  protected openEditUnit(unit: RoomUnit): void {
    this.openUnitForm(unit);
  }

  protected deleteType(type: RoomType): void {
    this.roomsService
      .deleteRoomType(this.hotelId(), type.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.roomTypes.update((types) => types.filter((entry) => entry.id !== type.id));
          if (this.unitTypeFilter() === type.id) {
            this.unitTypeFilter.set('ALL');
          }
          this.availabilityResult.set(null);
          toast.success('Tipo de habitación eliminado');
        },
        error: (error: unknown) => {
          toast.error(getApiErrorMessage(error, 'No se pudo eliminar el tipo de habitación.'));
          this.loadRooms(false);
        },
      });
  }

  protected deleteUnit(unit: RoomUnit): void {
    this.roomsService
      .deleteRoomUnit(this.hotelId(), unit.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.units.update((units) => units.filter((entry) => entry.id !== unit.id));
          this.availabilityResult.set(null);
          toast.success('Habitación eliminada');
        },
        error: (error: unknown) => {
          toast.error(getApiErrorMessage(error, 'No se pudo eliminar la habitación.'));
          this.loadRooms(false);
        },
      });
  }

  protected checkAvailability(): void {
    if (this.availabilityLoading()) {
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

    const query: RoomAvailabilityQuery = {
      checkIn: toApiDate(value.checkIn),
      checkOut: toApiDate(value.checkOut),
      guests: Number(value.guests),
    };

    this.availabilityLoading.set(true);
    this.availabilityError.set(null);

    this.roomsService
      .getAvailability(this.hotelId(), query)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.availabilityLoading.set(false)),
      )
      .subscribe({
        next: (result) => {
          this.availabilityResult.set(result);
        },
        error: (error: unknown) => {
          this.availabilityResult.set(null);
          this.availabilityError.set(
            getApiErrorMessage(error, 'No se pudo consultar la disponibilidad.'),
          );
        },
      });
  }

  private openTypeForm(roomType: RoomType | null): void {
    const ref = this.dialog.open<RoomType, RoomTypeFormContext>(RoomTypeFormComponent, {
      context: { hotelId: this.hotelId(), roomType },
      contentClass: 'sm:max-w-lg',
      ariaLabel: roomType ? 'Editar tipo de habitación' : 'Nuevo tipo de habitación',
    });

    ref.closed$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((saved) => {
      if (!saved) {
        return;
      }

      if (roomType) {
        this.roomTypes.update((types) =>
          sortRoomTypes(types.map((type) => (type.id === saved.id ? saved : type))),
        );
        toast.success('Tipo de habitación actualizado');
      } else {
        this.roomTypes.update((types) => sortRoomTypes([...types, saved]));
        toast.success('Tipo de habitación creado');
      }
      this.availabilityResult.set(null);
    });
  }

  private openUnitForm(unit: RoomUnit | null, defaultRoomTypeId?: string): void {
    const ref = this.dialog.open<RoomUnit, RoomUnitFormContext>(RoomUnitFormComponent, {
      context: {
        hotelId: this.hotelId(),
        roomTypes: this.roomTypes(),
        roomUnit: unit,
        defaultRoomTypeId,
      },
      contentClass: 'sm:max-w-lg',
      ariaLabel: unit ? 'Editar habitación' : 'Nueva habitación',
    });

    ref.closed$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((saved) => {
      if (!saved) {
        return;
      }

      if (unit) {
        this.units.update((units) =>
          sortRoomUnits(units.map((entry) => (entry.id === saved.id ? saved : entry))),
        );
        toast.success('Habitación actualizada');
      } else {
        this.units.update((units) => sortRoomUnits([...units, saved]));
        toast.success('Habitación creada');
      }
      this.availabilityResult.set(null);
    });
  }

  private loadRooms(showLoading = true): void {
    if (showLoading) {
      this.loading.set(true);
    }
    this.errorMessage.set(null);

    forkJoin({
      roomTypes: this.roomsService.listRoomTypes(this.hotelId()),
      units: this.roomsService.listRoomUnits(this.hotelId()),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ roomTypes, units }) => {
          this.roomTypes.set(sortRoomTypes(roomTypes));
          this.units.set(sortRoomUnits(units));
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.errorMessage.set(
            getApiErrorMessage(error, 'No se pudieron cargar las habitaciones.'),
          );
          this.loading.set(false);
        },
      });
  }
}
