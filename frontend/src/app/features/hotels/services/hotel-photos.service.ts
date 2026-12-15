import { HttpClient, type HttpEvent } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import type {
  CloudinaryUploadResponse,
  HotelPhoto,
  RegisterPhotoRequest,
  UpdatePhotoRequest,
  UploadSignature,
} from '../models/hotel-photo.model';

@Injectable({ providedIn: 'root' })
export class HotelPhotosService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/hotels`;

  list(hotelId: string): Observable<HotelPhoto[]> {
    return this.http.get<HotelPhoto[]>(`${this.baseUrl}/${hotelId}/photos`);
  }

  getUploadSignature(hotelId: string): Observable<UploadSignature> {
    return this.http.post<UploadSignature>(
      `${this.baseUrl}/${hotelId}/photos/upload-signature`,
      null,
    );
  }

  register(hotelId: string, payload: RegisterPhotoRequest): Observable<HotelPhoto> {
    return this.http.post<HotelPhoto>(`${this.baseUrl}/${hotelId}/photos`, payload);
  }

  update(
    hotelId: string,
    photoId: string,
    payload: UpdatePhotoRequest,
  ): Observable<HotelPhoto> {
    return this.http.patch<HotelPhoto>(
      `${this.baseUrl}/${hotelId}/photos/${photoId}`,
      payload,
    );
  }

  setPrimary(hotelId: string, photoId: string): Observable<HotelPhoto> {
    return this.http.patch<HotelPhoto>(
      `${this.baseUrl}/${hotelId}/photos/${photoId}/primary`,
      null,
    );
  }

  delete(hotelId: string, photoId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${hotelId}/photos/${photoId}`);
  }

  /** Subida directa a Cloudinary con eventos de progreso. */
  uploadImage(
    uploadUrl: string,
    formData: FormData,
  ): Observable<HttpEvent<CloudinaryUploadResponse>> {
    return this.http.post<CloudinaryUploadResponse>(uploadUrl, formData, {
      reportProgress: true,
      observe: 'events',
    });
  }
}
