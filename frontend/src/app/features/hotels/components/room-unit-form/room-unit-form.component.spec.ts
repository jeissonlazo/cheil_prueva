import { DIALOG_DATA } from '@angular/cdk/dialog';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import type { FormGroup } from '@angular/forms';
import { BrnDialogRef } from '@spartan-ng/brain/dialog';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomType } from '../../models/room-type.model';
import type { RoomUnit } from '../../models/room-unit.model';
import { RoomsService } from '../../services/rooms.service';
import { RoomUnitFormComponent, type RoomUnitFormContext } from './room-unit-form.component';

type MockFn = ReturnType<typeof vi.fn>;

const hotelId = 'hotel-id';
const roomType: RoomType = {
  id: 'rt-1',
  hotelId,
  name: 'Estándar',
  description: null,
  capacity: 2,
  bedConfiguration: null,
  basePrice: 180000,
  currency: 'COP',
  status: 'ACTIVE',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const roomUnit: RoomUnit = {
  id: 'u-1',
  hotelId,
  roomTypeId: roomType.id,
  roomTypeName: roomType.name,
  roomNumber: '101',
  floor: 1,
  status: 'AVAILABLE',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('RoomUnitFormComponent', () => {
  let roomsServiceMock: { createRoomUnit: MockFn; updateRoomUnit: MockFn };
  let dialogRefMock: { close: MockFn };

  beforeEach(() => {
    vi.clearAllMocks();
    roomsServiceMock = { createRoomUnit: vi.fn(), updateRoomUnit: vi.fn() };
    dialogRefMock = { close: vi.fn() };
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  async function setup(
    context: RoomUnitFormContext,
  ): Promise<ComponentFixture<RoomUnitFormComponent>> {
    await TestBed.configureTestingModule({
      imports: [RoomUnitFormComponent],
      providers: [
        { provide: RoomsService, useValue: roomsServiceMock },
        { provide: BrnDialogRef, useValue: dialogRefMock },
        { provide: DIALOG_DATA, useValue: context },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(RoomUnitFormComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('crea la unidad aceptando el piso numérico del input type="number"', () => {
    const saved = { ...roomUnit, id: 'u-new' };
    roomsServiceMock.createRoomUnit.mockReturnValue(of(saved));

    return setup({ hotelId, roomTypes: [roomType], roomUnit: null }).then((fixture) => {
      const component = fixture.componentInstance as unknown as {
        form: FormGroup;
        submit(): void;
      };
      component.form.patchValue({ roomNumber: ' 101 ', floor: 1 });
      component.submit();

      expect(roomsServiceMock.createRoomUnit).toHaveBeenCalledWith(hotelId, {
        roomTypeId: roomType.id,
        roomNumber: '101',
        floor: 1,
        status: 'AVAILABLE',
      });
      expect(dialogRefMock.close).toHaveBeenCalledWith(saved);
    });
  });

  it('envía floor null cuando el piso queda vacío', async () => {
    roomsServiceMock.createRoomUnit.mockReturnValue(of(roomUnit));
    const fixture = await setup({
      hotelId,
      roomTypes: [roomType],
      roomUnit: null,
      defaultRoomTypeId: roomType.id,
    });
    const component = fixture.componentInstance as unknown as {
      form: FormGroup;
      submit(): void;
    };

    component.form.patchValue({ roomNumber: '202', floor: '' });
    component.submit();

    expect(roomsServiceMock.createRoomUnit).toHaveBeenCalledWith(
      hotelId,
      expect.objectContaining({ roomNumber: '202', floor: null }),
    );
  });

  it('actualiza una unidad existente', async () => {
    const updated = { ...roomUnit, roomNumber: '205', floor: 2, status: 'MAINTENANCE' as const };
    roomsServiceMock.updateRoomUnit.mockReturnValue(of(updated));
    const fixture = await setup({ hotelId, roomTypes: [roomType], roomUnit });
    const component = fixture.componentInstance as unknown as {
      form: FormGroup;
      submit(): void;
    };

    component.form.patchValue({ roomNumber: '205', floor: 2, status: 'MAINTENANCE' });
    component.submit();

    expect(roomsServiceMock.updateRoomUnit).toHaveBeenCalledWith(hotelId, roomUnit.id, {
      roomTypeId: roomType.id,
      roomNumber: '205',
      floor: 2,
      status: 'MAINTENANCE',
    });
    expect(dialogRefMock.close).toHaveBeenCalledWith(updated);
  });
});
