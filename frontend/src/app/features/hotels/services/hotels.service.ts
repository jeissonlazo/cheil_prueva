import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type {
  HotelAmenityCatalogEntry,
  HotelFilterOptions,
} from '../models/hotel-filter-options.model';
import type { HotelFilter } from '../models/hotel-filter.model';
import type {
  CreateHotelRequest,
  Hotel,
  HotelStatus,
  UpdateHotelRequest,
} from '../models/hotel.model';
import type { PaginatedHotelsResponse } from '../models/hotel-response.model';

@Injectable({ providedIn: 'root' })
export class HotelsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/hotels`;

  /**
   * Lista hoteles. Con sesión ADMIN el backend permite filtrar por estado y ver
   * inactivos; sin sesión devuelve solo hoteles ACTIVE.
   */
  list(filter: HotelFilter): Observable<PaginatedHotelsResponse> {
    let params = new HttpParams();

    if (filter.search?.trim()) {
      params = params.set('search', filter.search.trim());
    }
    if (filter.city?.trim()) {
      params = params.set('city', filter.city.trim());
    }
    if (filter.destination?.trim()) {
      params = params.set('destination', filter.destination.trim());
    }
    if (filter.accommodationTypes?.length) {
      for (const type of filter.accommodationTypes) {
        params = params.append('accommodationTypes', type);
      }
    }
    if (filter.propertyType) {
      params = params.set('propertyType', filter.propertyType);
    }
    if (filter.checkIn) {
      params = params.set('checkIn', filter.checkIn);
    }
    if (filter.checkOut) {
      params = params.set('checkOut', filter.checkOut);
    }
    if (filter.adults !== undefined) {
      params = params.set('adults', filter.adults);
    }
    if (filter.children !== undefined) {
      params = params.set('children', filter.children);
    }
    if (filter.rooms !== undefined) {
      params = params.set('rooms', filter.rooms);
    }
    if (filter.minRating !== undefined) {
      params = params.set('minRating', filter.minRating);
    }
    if (filter.maxRating !== undefined) {
      params = params.set('maxRating', filter.maxRating);
    }
    if (filter.minPrice !== undefined) {
      params = params.set('minPrice', filter.minPrice);
    }
    if (filter.maxPrice !== undefined) {
      params = params.set('maxPrice', filter.maxPrice);
    }
    if (filter.minStarCategory !== undefined) {
      params = params.set('minStarCategory', filter.minStarCategory);
    }
    if (filter.minGuestScore !== undefined) {
      params = params.set('minGuestScore', filter.minGuestScore);
    }
    if (filter.amenities?.length) {
      for (const code of filter.amenities) {
        params = params.append('amenities', code);
      }
    }
    if (filter.sortBy) {
      params = params.set('sortBy', filter.sortBy);
    }
    if (filter.sortOrder) {
      params = params.set('sortOrder', filter.sortOrder);
    }
    if (filter.status) {
      params = params.set('status', filter.status);
    }
    if (filter.page !== undefined) {
      params = params.set('page', filter.page);
    }
    if (filter.limit !== undefined) {
      params = params.set('limit', filter.limit);
    }

    return this.http.get<PaginatedHotelsResponse>(this.baseUrl, { params });
  }

  getById(id: string): Observable<Hotel> {
    return this.http.get<Hotel>(`${this.baseUrl}/${id}`);
  }

  /** Ciudades con hoteles activos, para el filtro del catálogo público. */
  listCities(): Observable<string[]> {
    return this.http.get<string[]>(`${this.baseUrl}/cities`);
  }

  /** Rango real de precios y servicios del panel público. */
  getFilterOptions(): Observable<HotelFilterOptions> {
    return this.http.get<HotelFilterOptions>(`${this.baseUrl}/filter-options`);
  }

  /** Catálogo completo de servicios para el formulario admin. */
  getAmenityCatalog(): Observable<HotelAmenityCatalogEntry[]> {
    return this.http.get<HotelAmenityCatalogEntry[]>(`${this.baseUrl}/amenity-catalog`);
  }

  create(payload: CreateHotelRequest): Observable<Hotel> {
    return this.http.post<Hotel>(this.baseUrl, payload);
  }

  update(id: string, payload: UpdateHotelRequest): Observable<Hotel> {
    return this.http.patch<Hotel>(`${this.baseUrl}/${id}`, payload);
  }

  updateStatus(id: string, status: HotelStatus): Observable<Hotel> {
    return this.http.patch<Hotel>(`${this.baseUrl}/${id}/status`, { status });
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
