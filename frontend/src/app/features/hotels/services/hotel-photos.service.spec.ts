import { HttpEventType, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import type { HotelPhoto, UploadSignature } from '../models/hotel-photo.model';
import { HotelPhotosService } from './hotel-photos.service';

const hotelId = '11111111-1111-4111-8111-111111111111';

const photo: HotelPhoto = {
  id: '22222222-2222-4222-8222-222222222222',
  url: 'https://res.cloudinary.com/demo/image/upload/nts-hotels/hotel/foto.png',
  altText: 'Fachada',
  isPrimary: true,
  sortOrder: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const signature: UploadSignature = {
  cloudName: 'demo',
  apiKey: 'demo-key',
  folder: `nts-hotels/${hotelId}`,
  timestamp: 1700000000,
  signature: 'firma',
  uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload',
  maxFileSizeMb: 5,
  maxFileSizeBytes: 5 * 1024 * 1024,
  allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
};

describe('HotelPhotosService', () => {
  let service: HotelPhotosService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(HotelPhotosService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    TestBed.resetTestingModule();
  });

  it('lista las fotos del hotel', () => {
    let received: HotelPhoto[] | undefined;

    service.list(hotelId).subscribe((result) => {
      received = result;
    });

    const request = httpMock.expectOne(`${environment.apiUrl}/hotels/${hotelId}/photos`);
    expect(request.request.method).toBe('GET');
    request.flush([photo]);

    expect(received).toEqual([photo]);
  });

  it('obtiene la firma de subida', () => {
    let received: UploadSignature | undefined;

    service.getUploadSignature(hotelId).subscribe((result) => {
      received = result;
    });

    const request = httpMock.expectOne(
      `${environment.apiUrl}/hotels/${hotelId}/photos/upload-signature`,
    );
    expect(request.request.method).toBe('POST');
    request.flush(signature);

    expect(received).toEqual(signature);
  });

  it('registra una fotografía', () => {
    const payload = {
      publicId: `nts-hotels/${hotelId}/foto`,
      url: photo.url,
      altText: 'Fachada',
      isPrimary: true,
    };

    service.register(hotelId, payload).subscribe();

    const request = httpMock.expectOne(`${environment.apiUrl}/hotels/${hotelId}/photos`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush(photo);
  });

  it('actualiza altText y orden', () => {
    const payload = { altText: 'Nueva', sortOrder: 3 };

    service.update(hotelId, photo.id, payload).subscribe();

    const request = httpMock.expectOne(
      `${environment.apiUrl}/hotels/${hotelId}/photos/${photo.id}`,
    );
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual(payload);
    request.flush({ ...photo, ...payload });
  });

  it('marca una fotografía como principal', () => {
    service.setPrimary(hotelId, photo.id).subscribe();

    const request = httpMock.expectOne(
      `${environment.apiUrl}/hotels/${hotelId}/photos/${photo.id}/primary`,
    );
    expect(request.request.method).toBe('PATCH');
    request.flush(photo);
  });

  it('elimina una fotografía', () => {
    let completed = false;

    service.delete(hotelId, photo.id).subscribe({
      complete: () => {
        completed = true;
      },
    });

    const request = httpMock.expectOne(
      `${environment.apiUrl}/hotels/${hotelId}/photos/${photo.id}`,
    );
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });

    expect(completed).toBe(true);
  });

  it('sube la imagen a Cloudinary como FormData con progreso', () => {
    const formData = new FormData();
    formData.append('file', new File(['x'], 'foto.png', { type: 'image/png' }));
    let eventType: number | undefined;

    service.uploadImage(signature.uploadUrl, formData).subscribe((event) => {
      eventType = event.type;
    });

    const request = httpMock.expectOne(signature.uploadUrl);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBeInstanceOf(FormData);
    expect(request.request.reportProgress).toBe(true);
    request.flush({ public_id: 'nts-hotels/hotel/foto', secure_url: photo.url });

    expect(eventType).toBe(HttpEventType.Response);
  });
});
