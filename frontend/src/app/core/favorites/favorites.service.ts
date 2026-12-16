import { Injectable, signal } from '@angular/core';

const FAVORITES_STORAGE_KEY = 'nts.favoriteHotels';

/**
 * Favoritos locales del dispositivo. No hay todavía un módulo de favoritos
 * en backend, por lo que esta selección no se sincroniza entre dispositivos.
 */
@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private readonly favoriteIds = signal<ReadonlySet<string>>(this.readFromStorage());
  readonly favorites = this.favoriteIds.asReadonly();

  toggle(hotelId: string): void {
    const next = new Set(this.favoriteIds());
    if (next.has(hotelId)) {
      next.delete(hotelId);
    } else {
      next.add(hotelId);
    }
    this.favoriteIds.set(next);
    this.writeToStorage(next);
  }

  private readFromStorage(): ReadonlySet<string> {
    try {
      if (typeof localStorage === 'undefined') {
        return new Set();
      }
      const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
      if (!raw) {
        return new Set();
      }
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return new Set();
      }
      return new Set(parsed.filter((item): item is string => typeof item === 'string'));
    } catch {
      return new Set();
    }
  }

  private writeToStorage(ids: ReadonlySet<string>): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify([...ids]));
      }
    } catch {
      // El navegador puede bloquear localStorage (modo privado, cuota, etc.).
    }
  }
}
