import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import type {
  HotelReviewMine,
  PaginatedHotelReviewsResponse,
} from '../models/hotel-review.model';
import { HotelReviewsService } from './hotel-reviews.service';

const hotelId = '11111111-1111-4111-8111-111111111111';

const page: PaginatedHotelReviewsResponse = {
  items: [
    {
      id: 'review-1',
      rating: 5,
      comment: 'Excelente',
      createdAt: '2026-12-16T10:00:00.000Z',
      user: { firstName: 'Ana', lastName: 'Pérez' },
    },
  ],
  pagination: { page: 1, limit: 5, totalItems: 1, totalPages: 1 },
};

describe('HotelReviewsService', () => {
  let service: HotelReviewsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(HotelReviewsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    TestBed.resetTestingModule();
  });

  it('lista reseñas con paginación y orden', () => {
    let received: PaginatedHotelReviewsResponse | undefined;
    service
      .list(hotelId, { page: 2, limit: 5, sortBy: 'rating', sortOrder: 'asc' })
      .subscribe((result) => {
        received = result;
      });

    const request = httpMock.expectOne(
      (candidate) => candidate.url === `${environment.apiUrl}/hotels/${hotelId}/reviews`,
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('limit')).toBe('5');
    expect(request.request.params.get('sortBy')).toBe('rating');
    expect(request.request.params.get('sortOrder')).toBe('asc');
    request.flush(page);

    expect(received).toEqual(page);
  });

  it('normaliza a null la respuesta sin reseña propia', () => {
    let received: HotelReviewMine | null | undefined;
    service.getMine(hotelId).subscribe((result) => {
      received = result;
    });

    const request = httpMock.expectOne(
      `${environment.apiUrl}/hotels/${hotelId}/reviews/me`,
    );
    expect(request.request.method).toBe('GET');
    request.flush({});

    expect(received).toBeNull();
  });

  it('devuelve la reseña propia cuando existe', () => {
    const mine: HotelReviewMine = {
      id: 'mine-1',
      hotelId,
      rating: 4,
      comment: 'Muy bien',
      createdAt: '2026-12-16T10:00:00.000Z',
      updatedAt: '2026-12-16T11:00:00.000Z',
    };
    let received: HotelReviewMine | null | undefined;
    service.getMine(hotelId).subscribe((result) => {
      received = result;
    });

    httpMock
      .expectOne(`${environment.apiUrl}/hotels/${hotelId}/reviews/me`)
      .flush(mine);

    expect(received).toEqual(mine);
  });

  it('crea/actualiza la reseña propia con POST', () => {
    const payload = { rating: 5, comment: 'Excelente' };
    service.upsert(hotelId, payload).subscribe();

    const request = httpMock.expectOne(
      `${environment.apiUrl}/hotels/${hotelId}/reviews`,
    );
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush({
      id: 'review-1',
      hotelId,
      ...payload,
      createdAt: '2026-12-16T10:00:00.000Z',
      hotelRating: { ratingAvg: 5, reviewCount: 1 },
    });
  });

  it('elimina la reseña propia con DELETE', () => {
    let completed = false;
    service.deleteMine(hotelId).subscribe({
      complete: () => {
        completed = true;
      },
    });

    const request = httpMock.expectOne(
      `${environment.apiUrl}/hotels/${hotelId}/reviews/me`,
    );
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(completed).toBe(true);
  });
});
