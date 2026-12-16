import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FavoritesService } from './favorites.service';

describe('FavoritesService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('alterna favoritos y los guarda en localStorage', () => {
    const service = TestBed.inject(FavoritesService);

    expect(service.favorites().size).toBe(0);

    service.toggle('hotel-1');
    expect(service.favorites().has('hotel-1')).toBe(true);
    expect(localStorage.getItem('nts.favoriteHotels')).toContain('hotel-1');

    service.toggle('hotel-1');
    expect(service.favorites().has('hotel-1')).toBe(false);
    expect(localStorage.getItem('nts.favoriteHotels')).toBe('[]');
  });

  it('tolera contenido inválido en localStorage', () => {
    localStorage.setItem('nts.favoriteHotels', 'no-es-json');

    const service = TestBed.inject(FavoritesService);

    expect(service.favorites().size).toBe(0);
  });
});
