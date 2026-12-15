import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HotelCatalogFiltersValue } from '../../models/hotel-catalog-filters.model';
import { HotelCatalogFiltersComponent } from './hotel-catalog-filters.component';

describe('HotelCatalogFiltersComponent', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({
      imports: [HotelCatalogFiltersComponent],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  function createFilters(initialFilters: HotelCatalogFiltersValue) {
    const fixture = TestBed.createComponent(HotelCatalogFiltersComponent);
    fixture.componentRef.setInput('cities', ['Bogotá', 'Cali']);
    fixture.componentRef.setInput('initialFilters', initialFilters);
    fixture.detectChanges();
    const received: HotelCatalogFiltersValue[] = [];
    fixture.componentInstance.filtersChange.subscribe((value) => received.push(value));
    return { fixture, received };
  }

  it('emite la búsqueda con debounce de 350 ms', () => {
    const { fixture, received } = createFilters({
      search: '',
      city: '',
      sort: 'name_asc',
    });

    const input = fixture.nativeElement.querySelector('#catalog-search') as HTMLInputElement;
    input.value = '  Central  ';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    vi.advanceTimersByTime(200);
    expect(received).toHaveLength(0);

    vi.advanceTimersByTime(200);
    expect(received).toEqual([{ search: 'Central', city: '', sort: 'name_asc' }]);
  });

  it('emite ciudad y orden de inmediato', () => {
    const { fixture, received } = createFilters({
      search: '',
      city: '',
      sort: 'name_asc',
    });

    const citySelect = fixture.nativeElement.querySelector('#catalog-city') as HTMLSelectElement;
    citySelect.value = 'Cali';
    citySelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(received.at(-1)).toEqual({ search: '', city: 'Cali', sort: 'name_asc' });

    const sortSelect = fixture.nativeElement.querySelector('#catalog-sort') as HTMLSelectElement;
    sortSelect.value = 'city_desc';
    sortSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(received.at(-1)).toEqual({ search: '', city: 'Cali', sort: 'city_desc' });
  });

  it('respeta los filtros iniciales y los limpia todos', () => {
    const { fixture, received } = createFilters({
      search: 'Central',
      city: 'Bogotá',
      sort: 'recent',
    });

    expect(
      (fixture.nativeElement.querySelector('#catalog-search') as HTMLInputElement).value,
    ).toBe('Central');
    expect(
      (fixture.nativeElement.querySelector('#catalog-city') as HTMLSelectElement).value,
    ).toBe('Bogotá');
    expect(
      (fixture.nativeElement.querySelector('#catalog-sort') as HTMLSelectElement).value,
    ).toBe('recent');
    expect(received).toHaveLength(0);

    const clearButton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    clearButton.click();
    fixture.detectChanges();

    expect(received.at(-1)).toEqual({ search: '', city: '', sort: 'name_asc' });
    expect(
      (fixture.nativeElement.querySelector('#catalog-search') as HTMLInputElement).value,
    ).toBe('');
  });
});
