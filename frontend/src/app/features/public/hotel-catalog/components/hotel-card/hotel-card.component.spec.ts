import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Hotel } from '../../../../hotels/models/hotel.model';
import { HotelCardComponent } from './hotel-card.component';

const baseHotel: Hotel = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Hotel Central',
  description: 'Hotel céntrico con habitaciones cómodas.',
  address: 'Calle 10 # 20-30',
  city: 'Bogotá',
  country: 'Colombia',
  accommodationType: 'HOTEL',
  starCategory: 4,
  amenities: ['Piscina', 'Desayuno', 'Wi-Fi', 'Spa'],
  amenityCodes: ['POOL', 'BREAKFAST', 'WIFI', 'SPA'],
  status: 'ACTIVE',
  rating: null,
  reviewCount: 0,
  primaryPhotoUrl: null,
  priceFrom: 180000,
  currency: 'COP',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function normalizeText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

describe('HotelCardComponent', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [HotelCardComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  function createCard(hotel: Hotel) {
    const fixture = TestBed.createComponent(HotelCardComponent);
    fixture.componentRef.setInput('hotel', hotel);
    fixture.detectChanges();
    return fixture;
  }

  it('muestra portada, tipo, ubicación, amenidades, precio y CTA "Ver hotel"', () => {
    const fixture = createCard({
      ...baseHotel,
      accommodationType: 'APARTMENT',
      city: 'Cartagena',
      primaryPhotoUrl: 'https://res.cloudinary.com/demo/image/upload/central.jpg',
    });
    fixture.componentRef.setInput('queryParams', {
      checkIn: '2099-01-10',
      checkOut: '2099-01-12',
      guests: '2',
      rooms: '1',
    });
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const image = element.querySelector('.hotel-card__image') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe(
      'https://res.cloudinary.com/demo/image/upload/central.jpg',
    );
    expect(image.getAttribute('alt')).toBe('Fotografía de Hotel Central');

    const text = normalizeText(element.textContent);
    expect(text).toContain('Hotel Central');
    expect(text).toContain('Apartamento');
    expect(text).toContain('Cartagena, Colombia');
    expect(text).toContain('Sin reseñas');
    expect(text).toContain('Piscina');
    expect(text).toContain('Desayuno');
    expect(text).toContain('Wi-Fi');
    expect(text).toContain('+1 más');
    expect(text).not.toContain('Spa');
    expect(text).toContain('Desde');
    expect(text).toContain('180.000');
    expect(text).toContain('/ noche');
    expect(text).toContain('Ver hotel');

    const detailLink = Array.from(element.querySelectorAll('a')).find((link) =>
      link.textContent?.includes('Ver hotel'),
    );
    expect(detailLink?.getAttribute('href')).toContain(
      '/hotels/11111111-1111-4111-8111-111111111111?checkIn=2099-01-10',
    );
  });

  it('usa el placeholder "Foto del hotel" y muestra la calificación solo si existe', () => {
    const fixture = createCard({
      ...baseHotel,
      name: 'Hotel Pacífico',
      amenities: [],
      rating: 4.5,
      reviewCount: 12,
      priceFrom: null,
      currency: null,
    });

    const element = fixture.nativeElement as HTMLElement;
    const placeholder = element.querySelector('.hotel-card__placeholder') as HTMLElement;
    expect(placeholder.textContent).toContain('Foto del hotel');
    expect(element.querySelector('.hotel-card__image')).toBeNull();

    const text = normalizeText(element.textContent);
    expect(text).toContain('4.5');
    expect(text).toContain('Excepcional');
    expect(text).toContain('12 reseñas');
    expect(text).not.toContain('Sin reseñas');
    expect(text).toContain('Precio no disponible');

    const amenities = element.querySelector('.hotel-card__amenities');
    expect(amenities).toBeNull();
  });

  it('guarda el favorito localmente y lo alterna sin navegar', () => {
    const fixture = createCard(baseHotel);
    const element = fixture.nativeElement as HTMLElement;
    const favorite = element.querySelector('.hotel-card__favorite') as HTMLButtonElement;

    expect(favorite.getAttribute('aria-pressed')).toBe('false');
    favorite.click();
    fixture.detectChanges();

    expect(favorite.getAttribute('aria-pressed')).toBe('true');
    expect(favorite.getAttribute('aria-label')).toBe('Quitar de favoritos');
    expect(localStorage.getItem('nts.favoriteHotels')).toContain(baseHotel.id);
    expect(window.location.pathname).toBe('/');

    favorite.click();
    fixture.detectChanges();
    expect(favorite.getAttribute('aria-pressed')).toBe('false');
    expect(localStorage.getItem('nts.favoriteHotels')).not.toContain(baseHotel.id);
  });
});
