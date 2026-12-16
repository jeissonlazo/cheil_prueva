import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HotelFiltersValue } from '../../models/hotel-filter.model';
import { AdminHotelFiltersComponent } from './hotel-filters.component';

describe('AdminHotelFiltersComponent', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({ imports: [AdminHotelFiltersComponent] }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('emite la búsqueda con debounce de 350 ms', () => {
    const fixture = TestBed.createComponent(AdminHotelFiltersComponent);
    fixture.detectChanges();
    const received: HotelFiltersValue[] = [];
    fixture.componentInstance.filtersChange.subscribe((value) => received.push(value));

    const input = fixture.nativeElement.querySelector('#hotel-search') as HTMLInputElement;
    input.value = '  central ';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    vi.advanceTimersByTime(200);
    expect(received).toHaveLength(0);

    vi.advanceTimersByTime(200);
    expect(received).toEqual([{ search: 'central', status: '' }]);
  });

  it('emite el cambio de estado de inmediato combinado con la búsqueda', () => {
    const fixture = TestBed.createComponent(AdminHotelFiltersComponent);
    fixture.detectChanges();
    const received: HotelFiltersValue[] = [];
    fixture.componentInstance.filtersChange.subscribe((value) => received.push(value));

    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    select.value = 'INACTIVE';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(received).toEqual([{ search: '', status: 'INACTIVE' }]);
  });

  it('limpia ambos filtros y emite el estado vacío', () => {
    const fixture = TestBed.createComponent(AdminHotelFiltersComponent);
    fixture.detectChanges();
    const received: HotelFiltersValue[] = [];
    fixture.componentInstance.filtersChange.subscribe((value) => received.push(value));

    const input = fixture.nativeElement.querySelector('#hotel-search') as HTMLInputElement;
    input.value = 'central';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    vi.advanceTimersByTime(400);

    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    select.value = 'INACTIVE';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const clearButton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    clearButton.click();
    fixture.detectChanges();

    expect(received.at(-1)).toEqual({ search: '', status: '' });
  });
});
