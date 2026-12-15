import { DIALOG_DATA } from '@angular/cdk/dialog';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import type { FormGroup } from '@angular/forms';
import { BrnDialogRef } from '@spartan-ng/brain/dialog';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomType } from '../../models/room-type.model';
import { RoomsService } from '../../services/rooms.service';
import { RoomTypeFormComponent, type RoomTypeFormContext } from './room-type-form.component';

type MockFn = ReturnType<typeof vi.fn>;

const hotelId = 'hotel-id';
const roomType: RoomType = {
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
};

describe('RoomTypeFormComponent', () => {
  let roomsServiceMock: { createRoomType: MockFn; updateRoomType: MockFn };
  let dialogRefMock: { close: MockFn };

  beforeEach(() => {
    vi.clearAllMocks();
    roomsServiceMock = { createRoomType: vi.fn(), updateRoomType: vi.fn() };
    dialogRefMock = { close: vi.fn() };
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  async function setup(
    context: RoomTypeFormContext,
  ): Promise<ComponentFixture<RoomTypeFormComponent>> {
    await TestBed.configureTestingModule({
      imports: [RoomTypeFormComponent],
      providers: [
        { provide: RoomsService, useValue: roomsServiceMock },
        { provide: BrnDialogRef, useValue: dialogRefMock },
        { provide: DIALOG_DATA, useValue: context },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(RoomTypeFormComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('crea el tipo normalizando los campos', async () => {
    const saved = { ...roomType, id: 'rt-new', name: 'Suite' };
    roomsServiceMock.createRoomType.mockReturnValue(of(saved));
    const fixture = await setup({ hotelId, roomType: null });
    const component = fixture.componentInstance as unknown as {
      form: FormGroup;
      submit(): void;
    };

    component.form.patchValue({
      name: '  Suite  ',
      description: '  Amplia  ',
      capacity: 2,
      bedConfiguration: '  King  ',
      basePrice: 450000.5,
      currency: 'cop',
      status: 'INACTIVE',
    });
    component.submit();

    expect(roomsServiceMock.createRoomType).toHaveBeenCalledWith(hotelId, {
      name: 'Suite',
      description: 'Amplia',
      capacity: 2,
      bedConfiguration: 'King',
      basePrice: 450000.5,
      currency: 'COP',
      status: 'INACTIVE',
    });
    expect(dialogRefMock.close).toHaveBeenCalledWith(saved);
  });

  it('actualiza un tipo existente', async () => {
    const updated = { ...roomType, capacity: 4, description: null };
    roomsServiceMock.updateRoomType.mockReturnValue(of(updated));
    const fixture = await setup({ hotelId, roomType });
    const component = fixture.componentInstance as unknown as {
      form: FormGroup;
      submit(): void;
    };

    component.form.patchValue({ capacity: 4, description: '   ' });
    component.submit();

    expect(roomsServiceMock.updateRoomType).toHaveBeenCalledWith(hotelId, roomType.id, {
      name: roomType.name,
      description: null,
      capacity: 4,
      bedConfiguration: roomType.bedConfiguration,
      basePrice: roomType.basePrice,
      currency: roomType.currency,
      status: roomType.status,
    });
    expect(dialogRefMock.close).toHaveBeenCalledWith(updated);
  });
});
