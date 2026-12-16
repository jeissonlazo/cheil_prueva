import { HttpErrorResponse } from '@angular/common/http';
import type { WritableSignal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import type { FormGroup } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmDialogService } from '@spartan-ng/helm/dialog';
import type { RoomType } from '../../models/room-type.model';
import type { RoomUnit, RoomUnitStatus } from '../../models/room-unit.model';
import { RoomsService } from '../../services/rooms.service';
import { RoomTypeFormComponent } from '../room-type-form/room-type-form.component';
import { RoomUnitFormComponent } from '../room-unit-form/room-unit-form.component';
import { HotelRoomsManagerComponent } from './hotel-rooms-manager.component';

vi.mock('@spartan-ng/brain/sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

type MockFn = ReturnType<typeof vi.fn>;

const hotelId = 'hotel-id';

function makeType(overrides: Partial<RoomType> = {}): RoomType {
  return {
    id: 'rt-1',
    hotelId,
    name: 'Estándar',
    description: 'Habitación cómoda',
    capacity: 2,
    bedConfiguration: '1 cama doble',
    basePrice: 180000,
    currency: 'COP',
    status: 'ACTIVE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeUnit(overrides: Partial<RoomUnit> = {}): RoomUnit {
  return {
    id: 'u-1',
    hotelId,
    roomTypeId: 'rt-1',
    roomTypeName: 'Estándar',
    roomNumber: '101',
    floor: 1,
    status: 'AVAILABLE',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

interface ManagerTestApi {
  openCreateType(): void;
  openEditType(roomType: RoomType): void;
  openCreateUnit(defaultRoomTypeId?: string): void;
  openEditUnit(unit: RoomUnit): void;
  deleteType(roomType: RoomType): void;
  deleteUnit(unit: RoomUnit): void;
  checkAvailability(): void;
  selectTab(tab: 'types' | 'units' | 'availability'): void;
  onUnitTypeFilterChange(value: string | null | undefined): void;
  clearUnitFilters(): void;
  reload(): void;
  unitStatusFilter: WritableSignal<'ALL' | RoomUnitStatus>;
  availabilityForm: FormGroup;
}

describe('HotelRoomsManagerComponent', () => {
  let roomsServiceMock: {
    listRoomTypes: MockFn;
    listRoomUnits: MockFn;
    createRoomType: MockFn;
    updateRoomType: MockFn;
    deleteRoomType: MockFn;
    createRoomUnit: MockFn;
    updateRoomUnit: MockFn;
    deleteRoomUnit: MockFn;
    getAvailability: MockFn;
  };
  let dialogMock: { open: MockFn };

  beforeEach(async () => {
    vi.clearAllMocks();

    roomsServiceMock = {
      listRoomTypes: vi.fn().mockReturnValue(of([])),
      listRoomUnits: vi.fn().mockReturnValue(of([])),
      createRoomType: vi.fn(),
      updateRoomType: vi.fn(),
      deleteRoomType: vi.fn(),
      createRoomUnit: vi.fn(),
      updateRoomUnit: vi.fn(),
      deleteRoomUnit: vi.fn(),
      getAvailability: vi.fn(),
    };
    dialogMock = { open: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [HotelRoomsManagerComponent],
      providers: [
        { provide: RoomsService, useValue: roomsServiceMock },
        { provide: HlmDialogService, useValue: dialogMock },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function createComponent(): ComponentFixture<HotelRoomsManagerComponent> {
    const fixture = TestBed.createComponent(HotelRoomsManagerComponent);
    fixture.componentRef.setInput('hotelId', hotelId);
    fixture.detectChanges();
    fixture.detectChanges();
    return fixture;
  }

  function api(fixture: ComponentFixture<HotelRoomsManagerComponent>): ManagerTestApi {
    return fixture.componentInstance as unknown as ManagerTestApi;
  }

  it('carga tipos y unidades, y muestra estadísticas y tarjetas', () => {
    const estandar = makeType();
    const suite = makeType({
      id: 'rt-2',
      name: 'Suite',
      capacity: 4,
      basePrice: 450000,
    });
    roomsServiceMock.listRoomTypes.mockReturnValue(of([estandar, suite]));
    roomsServiceMock.listRoomUnits.mockReturnValue(
      of([
        makeUnit(),
        makeUnit({ id: 'u-2', roomNumber: '102', floor: 2, status: 'MAINTENANCE' }),
        makeUnit({
          id: 'u-201',
          roomTypeId: 'rt-2',
          roomTypeName: 'Suite',
          roomNumber: '201',
          floor: 2,
        }),
      ]),
    );

    const fixture = createComponent();

    expect(roomsServiceMock.listRoomTypes).toHaveBeenCalledWith(hotelId);
    expect(roomsServiceMock.listRoomUnits).toHaveBeenCalledWith(hotelId);
    expect(fixture.nativeElement.querySelectorAll('.hotel-rooms-manager__type-card')).toHaveLength(
      2,
    );

    const stat = (name: string) =>
      fixture.nativeElement.querySelector(`[data-stat="${name}"]`) as HTMLElement;
    expect(stat('types').textContent).toContain('2');
    expect(stat('units').textContent).toContain('3');
    expect(stat('available').textContent).toContain('2');
    expect(stat('maintenance').textContent).toContain('1');

    api(fixture).selectTab('units');
    fixture.detectChanges();

    const unitCards = fixture.nativeElement.querySelectorAll('.hotel-rooms-manager__unit-card');
    expect(unitCards).toHaveLength(3);
    expect(fixture.nativeElement.querySelector('[data-room-number="101"]').textContent).toContain(
      'Disponible',
    );
    expect(fixture.nativeElement.querySelector('[data-room-number="102"]').textContent).toContain(
      'Mantenimiento',
    );
  });

  it('filtra unidades por estado, búsqueda y tipo', () => {
    const estandar = makeType();
    const suite = makeType({ id: 'rt-2', name: 'Suite', capacity: 4 });
    roomsServiceMock.listRoomTypes.mockReturnValue(of([estandar, suite]));
    roomsServiceMock.listRoomUnits.mockReturnValue(
      of([
        makeUnit(),
        makeUnit({ id: 'u-102', roomNumber: '102', floor: 2, status: 'MAINTENANCE' }),
        makeUnit({
          id: 'u-201',
          roomTypeId: 'rt-2',
          roomTypeName: 'Suite',
          roomNumber: '201',
          floor: 2,
        }),
      ]),
    );

    const fixture = createComponent();
    const componentApi = api(fixture);
    componentApi.selectTab('units');
    fixture.detectChanges();

    const cards = () => fixture.nativeElement.querySelectorAll('.hotel-rooms-manager__unit-card');

    componentApi.unitStatusFilter.set('MAINTENANCE');
    fixture.detectChanges();
    expect(cards()).toHaveLength(1);
    expect(cards()[0].getAttribute('data-room-number')).toBe('102');

    componentApi.unitStatusFilter.set('ALL');
    fixture.detectChanges();

    const searchInput = fixture.nativeElement.querySelector(
      '#room-unit-search',
    ) as HTMLInputElement;
    searchInput.value = 'suite';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(cards()).toHaveLength(1);
    expect(cards()[0].getAttribute('data-room-number')).toBe('201');

    componentApi.clearUnitFilters();
    fixture.detectChanges();
    componentApi.onUnitTypeFilterChange('rt-1');
    fixture.detectChanges();
    expect(cards()).toHaveLength(2);
  });

  it('abre el diálogo de nuevo tipo y agrega el resultado', () => {
    const saved = makeType({
      id: 'rt-new',
      name: 'Suite',
      capacity: 4,
      basePrice: 450000,
    });
    dialogMock.open.mockReturnValue({ closed$: of(saved) });

    const fixture = createComponent();
    api(fixture).openCreateType();
    fixture.detectChanges();

    expect(dialogMock.open).toHaveBeenCalledWith(
      RoomTypeFormComponent,
      expect.objectContaining({
        context: { hotelId, roomType: null },
      }),
    );
    expect(toast.success).toHaveBeenCalledWith('Tipo de habitación creado');
    expect(fixture.nativeElement.querySelector('[data-type-name="Suite"]')).not.toBeNull();
  });

  it('abre el diálogo de edición de tipo con su contexto', () => {
    const existing = makeType();
    roomsServiceMock.listRoomTypes.mockReturnValue(of([existing]));
    const saved = { ...existing, name: 'Suite', capacity: 4 };
    dialogMock.open.mockReturnValue({ closed$: of(saved) });

    const fixture = createComponent();
    api(fixture).openEditType(existing);
    fixture.detectChanges();

    expect(dialogMock.open).toHaveBeenCalledWith(
      RoomTypeFormComponent,
      expect.objectContaining({
        context: { hotelId, roomType: existing },
      }),
    );
    expect(toast.success).toHaveBeenCalledWith('Tipo de habitación actualizado');
    expect(fixture.nativeElement.querySelector('[data-type-name="Suite"]')).not.toBeNull();
  });

  it('abre el diálogo de nueva unidad con tipo preseleccionado y agrega la unidad', () => {
    const type = makeType();
    roomsServiceMock.listRoomTypes.mockReturnValue(of([type]));
    const saved = makeUnit({ id: 'u-new', roomNumber: '101' });
    dialogMock.open.mockReturnValue({ closed$: of(saved) });

    const fixture = createComponent();
    const componentApi = api(fixture);
    componentApi.openCreateUnit('rt-1');

    expect(dialogMock.open).toHaveBeenCalledWith(
      RoomUnitFormComponent,
      expect.objectContaining({
        context: expect.objectContaining({
          hotelId,
          defaultRoomTypeId: 'rt-1',
          roomUnit: null,
        }),
      }),
    );
    expect(toast.success).toHaveBeenCalledWith('Habitación creada');

    componentApi.selectTab('units');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.hotel-rooms-manager__unit-card')).toHaveLength(
      1,
    );
  });

  it('no abre el diálogo de unidad si aún no hay tipos', () => {
    const fixture = createComponent();

    api(fixture).openCreateUnit();

    expect(dialogMock.open).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith('Primero crea un tipo de habitación.');
  });

  it('deshabilita el borrado de un tipo con unidades', () => {
    roomsServiceMock.listRoomTypes.mockReturnValue(of([makeType()]));
    roomsServiceMock.listRoomUnits.mockReturnValue(of([makeUnit()]));

    const fixture = createComponent();
    const card = fixture.nativeElement.querySelector('[data-type-name="Estándar"]') as HTMLElement;
    const deleteButton = Array.from(card.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === 'Eliminar',
    ) as HTMLButtonElement;

    expect(deleteButton.disabled).toBe(true);
  });

  it('elimina unidades y tipos llamando al servicio', () => {
    roomsServiceMock.listRoomTypes.mockReturnValue(of([makeType()]));
    roomsServiceMock.listRoomUnits.mockReturnValue(of([]));
    roomsServiceMock.deleteRoomType.mockReturnValue(of(undefined));
    roomsServiceMock.deleteRoomUnit.mockReturnValue(of(undefined));

    const fixture = createComponent();
    const componentApi = api(fixture);
    const type = makeType();
    const unit = makeUnit();

    componentApi.deleteUnit(unit);
    fixture.detectChanges();
    expect(roomsServiceMock.deleteRoomUnit).toHaveBeenCalledWith(hotelId, unit.id);
    expect(toast.success).toHaveBeenCalledWith('Habitación eliminada');

    componentApi.deleteType(type);
    fixture.detectChanges();
    expect(roomsServiceMock.deleteRoomType).toHaveBeenCalledWith(hotelId, type.id);
    expect(toast.success).toHaveBeenCalledWith('Tipo de habitación eliminado');
    expect(fixture.nativeElement.querySelectorAll('.hotel-rooms-manager__type-card')).toHaveLength(
      0,
    );
  });

  it('consulta disponibilidad y muestra los resultados', () => {
    roomsServiceMock.getAvailability.mockReturnValue(
      of({
        hotelId,
        checkIn: '2099-01-10',
        checkOut: '2099-01-12',
        guests: 2,
        roomTypes: [
          {
            roomTypeId: 'rt-1',
            name: 'Estándar',
            capacity: 2,
            basePrice: 180000,
            currency: 'COP',
            availableUnits: 2,
          },
        ],
      }),
    );

    const fixture = createComponent();
    const componentApi = api(fixture);
    componentApi.selectTab('availability');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('hlm-date-picker')).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('input[type="date"]')).toBeNull();

    componentApi.availabilityForm.setValue({
      checkIn: new Date(2099, 0, 10),
      checkOut: new Date(2099, 0, 12),
      guests: 2,
    });
    componentApi.checkAvailability();
    fixture.detectChanges();

    expect(roomsServiceMock.getAvailability).toHaveBeenCalledWith(hotelId, {
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      guests: 2,
    });
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Estándar');
    expect(text).toContain('2 disponibles');
  });

  it('no consulta disponibilidad si el rango de fechas es inválido', () => {
    const fixture = createComponent();
    const componentApi = api(fixture);
    componentApi.selectTab('availability');
    fixture.detectChanges();
    componentApi.availabilityForm.setValue({
      checkIn: new Date(2099, 0, 12),
      checkOut: new Date(2099, 0, 12),
      guests: 2,
    });
    componentApi.availabilityForm.markAllAsTouched();
    fixture.detectChanges();

    componentApi.checkAvailability();
    fixture.detectChanges();

    expect(roomsServiceMock.getAvailability).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent as string).toContain(
      'La fecha de salida debe ser posterior a la fecha de entrada.',
    );
  });

  it('muestra error de carga y permite reintentar', () => {
    roomsServiceMock.listRoomTypes
      .mockReturnValueOnce(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 500,
              statusText: 'Server Error',
              error: { message: 'Error interno del servidor' },
            }),
        ),
      )
      .mockReturnValue(of([makeType()]));
    roomsServiceMock.listRoomUnits
      .mockReturnValueOnce(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 500,
              statusText: 'Server Error',
              error: { message: 'Error interno del servidor' },
            }),
        ),
      )
      .mockReturnValue(of([]));

    const fixture = createComponent();
    expect(fixture.nativeElement.textContent as string).toContain(
      'No se pudieron cargar las habitaciones',
    );

    const retryButton = (
      Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[]
    ).find((button) => button.textContent?.trim() === 'Reintentar') as HTMLButtonElement;
    retryButton.click();
    fixture.detectChanges();
    fixture.detectChanges();

    expect(roomsServiceMock.listRoomTypes).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('[data-type-name="Estándar"]')).not.toBeNull();
  });
});
