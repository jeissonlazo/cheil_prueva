import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type {
  HotelReviewMine,
  HotelReviewQuery,
  PaginatedHotelReviewsResponse,
  UpsertHotelReviewRequest,
  UpsertHotelReviewResponse,
} from '../models/hotel-review.model';

@Injectable({ providedIn: 'root' })
export class HotelReviewsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/hotels`;

  list(hotelId: string, query: HotelReviewQuery = {}): Observable<PaginatedHotelReviewsResponse> {
    let params = new HttpParams();
    if (query.page !== undefined) {
      params = params.set('page', query.page);
    }
    if (query.limit !== undefined) {
      params = params.set('limit', query.limit);
    }
    if (query.sortBy) {
      params = params.set('sortBy', query.sortBy);
    }
    if (query.sortOrder) {
      params = params.set('sortOrder', query.sortOrder);
    }

    return this.http.get<PaginatedHotelReviewsResponse>(
      `${this.baseUrl}/${hotelId}/reviews`,
      { params },
    );
  }

  /**
   * La API devuelve la reseña o un cuerpo nulo si aún no existe; se normaliza
   * aquí para que el componente siempre reciba `null` en ese caso.
   */
  getMine(hotelId: string): Observable<HotelReviewMine | null> {
    return this.http
      .get<HotelReviewMine | null>(`${this.baseUrl}/${hotelId}/reviews/me`)
      .pipe(map((review) => (review && typeof review.rating === 'number' ? review : null)));
  }

  upsert(
    hotelId: string,
    payload: UpsertHotelReviewRequest,
  ): Observable<UpsertHotelReviewResponse> {
    return this.http.post<UpsertHotelReviewResponse>(
      `${this.baseUrl}/${hotelId}/reviews`,
      payload,
    );
  }

  deleteMine(hotelId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${hotelId}/reviews/me`);
  }
}
