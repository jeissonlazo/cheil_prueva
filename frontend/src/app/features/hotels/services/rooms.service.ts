import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type {
  RoomAvailabilityQuery,
  RoomAvailabilityResponse,
} from '../models/room-availability.model';
import type {
  CreateRoomTypeRequest,
  RoomType,
  UpdateRoomTypeRequest,
} from '../models/room-type.model';
import type {
  CreateRoomUnitRequest,
  RoomUnit,
  RoomUnitQuery,
  UpdateRoomUnitRequest,
} from '../models/room-unit.model';

@Injectable({ providedIn: 'root' })
export class RoomsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/hotels`;

  listRoomTypes(hotelId: string): Observable<RoomType[]> {
    return this.http.get<RoomType[]>(`${this.baseUrl}/${hotelId}/room-types`);
  }

  createRoomType(hotelId: string, payload: CreateRoomTypeRequest): Observable<RoomType> {
    return this.http.post<RoomType>(`${this.baseUrl}/${hotelId}/room-types`, payload);
  }

  updateRoomType(
    hotelId: string,
    roomTypeId: string,
    payload: UpdateRoomTypeRequest,
  ): Observable<RoomType> {
    return this.http.patch<RoomType>(
      `${this.baseUrl}/${hotelId}/room-types/${roomTypeId}`,
      payload,
    );
  }

  deleteRoomType(hotelId: string, roomTypeId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.baseUrl}/${hotelId}/room-types/${roomTypeId}`,
    );
  }

  listRoomUnits(hotelId: string, query: RoomUnitQuery = {}): Observable<RoomUnit[]> {
    let params = new HttpParams();

    if (query.roomTypeId) {
      params = params.set('roomTypeId', query.roomTypeId);
    }
    if (query.status) {
      params = params.set('status', query.status);
    }
    if (query.search?.trim()) {
      params = params.set('search', query.search.trim());
    }

    return this.http.get<RoomUnit[]>(`${this.baseUrl}/${hotelId}/room-units`, { params });
  }

  createRoomUnit(hotelId: string, payload: CreateRoomUnitRequest): Observable<RoomUnit> {
    return this.http.post<RoomUnit>(`${this.baseUrl}/${hotelId}/room-units`, payload);
  }

  updateRoomUnit(
    hotelId: string,
    unitId: string,
    payload: UpdateRoomUnitRequest,
  ): Observable<RoomUnit> {
    return this.http.patch<RoomUnit>(
      `${this.baseUrl}/${hotelId}/room-units/${unitId}`,
      payload,
    );
  }

  deleteRoomUnit(hotelId: string, unitId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${hotelId}/room-units/${unitId}`);
  }

  getAvailability(
    hotelId: string,
    query: RoomAvailabilityQuery,
  ): Observable<RoomAvailabilityResponse> {
    let params = new HttpParams()
      .set('checkIn', query.checkIn)
      .set('checkOut', query.checkOut)
      .set('guests', query.guests);

    if (query.rooms !== undefined) {
      params = params.set('rooms', query.rooms);
    }

    return this.http.get<RoomAvailabilityResponse>(
      `${this.baseUrl}/${hotelId}/availability`,
      { params },
    );
  }
}
