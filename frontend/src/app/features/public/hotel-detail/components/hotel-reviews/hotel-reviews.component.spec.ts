import { HttpErrorResponse } from '@angular/common/http';
import { signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../../../core/auth/auth.store';
import type {
  HotelReviewMine,
  PaginatedHotelReviewsResponse,
} from '../../../../hotels/models/hotel-review.model';
import type { Hotel } from '../../../../hotels/models/hotel.model';
import { HotelReviewsService } from '../../../../hotels/services/hotel-reviews.service';
import { HotelReviewsComponent } from './hotel-reviews.component';

const hotel: Hotel = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Hotel Central',
  description: 'Hotel céntrico',
  address: 'Calle 10 # 20-30',
  city: 'Bogotá',
  country: 'Colombia',
  accommodationType: 'HOTEL',
  starCategory: 4,
  amenities: [],
  amenityCodes: [],
  status: 'ACTIVE',
  rating: 4.5,
  reviewCount: 2,
  primaryPhotoUrl: null,
  priceFrom: 180000,
  currency: 'COP',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const reviewPage: PaginatedHotelReviewsResponse = {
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

const mineReview: HotelReviewMine = {
  id: 'mine-1',
  hotelId: hotel.id,
  rating: 4,
  comment: 'Muy bien',
  createdAt: '2026-12-16T10:00:00.000Z',
  updatedAt: '2026-12-16T11:00:00.000Z',
};

describe('HotelReviewsComponent', () => {
  let reviewsService: {
    list: ReturnType<typeof vi.fn>;
    getMine: ReturnType<typeof vi.fn>;
    upsert: ReturnType<typeof vi.fn>;
    deleteMine: ReturnType<typeof vi.fn>;
  };
  let authenticated: WritableSignal<boolean>;

  beforeEach(async () => {
    authenticated = signal(true);
    reviewsService = {
      list: vi.fn().mockReturnValue(of(reviewPage)),
      getMine: vi.fn().mockReturnValue(of(null)),
      upsert: vi.fn().mockReturnValue(
        of({
          id: 'review-1',
          hotelId: hotel.id,
          rating: 5,
          comment: 'Muy buen hotel',
          createdAt: '2026-12-16T10:00:00.000Z',
          hotelRating: { ratingAvg: 4.75, reviewCount: 3 },
        }),
      ),
      deleteMine: vi.fn().mockReturnValue(of(undefined)),
    };

    await TestBed.configureTestingModule({
      imports: [HotelReviewsComponent],
      providers: [
        provideRouter([]),
        { provide: HotelReviewsService, useValue: reviewsService },
        { provide: AuthStore, useValue: { isAuthenticated: authenticated } },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function createComponent() {
    const fixture = TestBed.createComponent(HotelReviewsComponent);
    fixture.componentRef.setInput('hotel', hotel);
    fixture.detectChanges();
    return fixture;
  }

  function findButton(
    fixture: ReturnType<typeof createComponent>,
    text: string,
  ): HTMLButtonElement | undefined {
    return Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((button) => button.textContent?.includes(text));
  }

  it('muestra el listado público y el aviso de inicio de sesión para anónimos', () => {
    authenticated.set(false);
    const fixture = createComponent();
    const element = fixture.nativeElement as HTMLElement;

    expect(reviewsService.list).toHaveBeenCalledWith(hotel.id, {
      page: 1,
      limit: 5,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
    expect(reviewsService.getMine).not.toHaveBeenCalled();

    const text = element.textContent as string;
    expect(text).toContain('Calificaciones y reseñas');
    expect(text).toContain('4.5');
    expect(text).toContain('Excepcional');
    expect(text).toContain('Ana Pérez');
    expect(text).toContain('Excelente');
    expect(text).toContain('Inicia sesión para calificar este hotel.');
    expect(element.querySelector('#hotel-review-comment')).toBeNull();
    expect(element.querySelector('a[href^="/login"]')).not.toBeNull();
  });

  it('valida y publica una calificación nueva', () => {
    const fixture = createComponent();
    const element = fixture.nativeElement as HTMLElement;
    const changed = vi.fn();
    fixture.componentInstance.reviewChanged.subscribe(changed);

    expect(element.textContent).toContain('Califica este hotel');
    expect(reviewsService.getMine).toHaveBeenCalledWith(hotel.id);

    const form = element.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(reviewsService.upsert).not.toHaveBeenCalled();
    expect(element.textContent).toContain('Selecciona una puntuación de 1 a 5.');

    const fiveStars = element.querySelector(
      'button[aria-label="Calificar con 5 estrellas"]',
    ) as HTMLButtonElement;
    fiveStars.click();
    fixture.detectChanges();

    const comment = element.querySelector('#hotel-review-comment') as HTMLTextAreaElement;
    comment.value = '  Muy buen hotel  ';
    comment.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(reviewsService.upsert).toHaveBeenCalledWith(hotel.id, {
      rating: 5,
      comment: 'Muy buen hotel',
    });
    expect(changed).toHaveBeenCalledTimes(1);
    expect(element.textContent).toContain('Tu calificación se publicó correctamente');
    expect(reviewsService.list).toHaveBeenCalledTimes(2);
  });

  it('carga la reseña propia en modo edición y permite eliminarla con confirmación', () => {
    reviewsService.getMine.mockReturnValue(of(mineReview));
    const fixture = createComponent();
    const element = fixture.nativeElement as HTMLElement;
    const changed = vi.fn();
    fixture.componentInstance.reviewChanged.subscribe(changed);

    expect(element.textContent).toContain('Tu calificación');
    expect(findButton(fixture, 'Actualizar calificación')).toBeDefined();
    expect(
      (element.querySelector('#hotel-review-comment') as HTMLTextAreaElement).value,
    ).toBe('Muy bien');
    expect(
      (
        element.querySelector(
          'button[aria-label="Calificar con 4 estrellas"]',
        ) as HTMLButtonElement
      ).getAttribute('aria-pressed'),
    ).toBe('true');

    findButton(fixture, 'Eliminar calificación')?.click();
    fixture.detectChanges();
    expect(element.textContent).toContain('¿Eliminar tu calificación?');

    findButton(fixture, 'Sí, eliminar')?.click();
    fixture.detectChanges();

    expect(reviewsService.deleteMine).toHaveBeenCalledWith(hotel.id);
    expect(changed).toHaveBeenCalledTimes(1);
    expect(element.textContent).toContain('Tu calificación se eliminó correctamente');
    expect(findButton(fixture, 'Publicar calificación')).toBeDefined();
    expect((element.querySelector('#hotel-review-comment') as HTMLTextAreaElement).value).toBe(
      '',
    );
  });

  it('ordena las reseñas por calificación y navega entre páginas', () => {
    authenticated.set(false);
    reviewsService.list.mockReturnValue(
      of({
        ...reviewPage,
        pagination: { page: 1, limit: 5, totalItems: 6, totalPages: 2 },
      }),
    );
    const fixture = createComponent();
    const element = fixture.nativeElement as HTMLElement;

    const sort = element.querySelector('#hotel-reviews-sort') as HTMLSelectElement;
    sort.value = 'rating_desc';
    sort.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(reviewsService.list).toHaveBeenLastCalledWith(hotel.id, {
      page: 1,
      limit: 5,
      sortBy: 'rating',
      sortOrder: 'desc',
    });

    findButton(fixture, 'Siguiente')?.click();
    fixture.detectChanges();

    expect(reviewsService.list).toHaveBeenLastCalledWith(hotel.id, {
      page: 2,
      limit: 5,
      sortBy: 'rating',
      sortOrder: 'desc',
    });
  });

  it('muestra el error de carga y permite reintentar', () => {
    authenticated.set(false);
    reviewsService.list.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 500,
            error: { message: 'No se pudieron leer las reseñas.' },
          }),
      ),
    );
    const fixture = createComponent();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('No se pudieron leer las reseñas.');

    findButton(fixture, 'Reintentar')?.click();
    fixture.detectChanges();

    expect(reviewsService.list).toHaveBeenCalledTimes(2);
    expect(element.textContent).toContain('Ana Pérez');
  });
});
