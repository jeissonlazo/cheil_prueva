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
  status: 'ACTIVE',
  rating: null,
  reviewCount: 0,
  primaryPhotoUrl: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('HotelCardComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HotelCardComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function createCard(hotel: Hotel) {
    const fixture = TestBed.createComponent(HotelCardComponent);
    fixture.componentRef.setInput('hotel', hotel);
    fixture.detectChanges();
    return fixture;
  }

  it('muestra la portada real y los datos del hotel', () => {
    const fixture = createCard({
      ...baseHotel,
      primaryPhotoUrl: 'https://res.cloudinary.com/demo/image/upload/central.jpg',
    });

    const image = fixture.nativeElement.querySelector(
      '.hotel-card__image',
    ) as HTMLImageElement;
    expect(image.getAttribute('src')).toBe(
      'https://res.cloudinary.com/demo/image/upload/central.jpg',
    );
    expect(image.getAttribute('alt')).toBe('Fotografía de Hotel Central');
    expect(fixture.nativeElement.textContent).toContain('Hotel Central');
    expect(fixture.nativeElement.textContent).toContain('Bogotá, Colombia');
    expect(fixture.nativeElement.textContent).toContain('Sin reseñas');
    expect(fixture.nativeElement.textContent).not.toContain('/ 5');
  });

  it('muestra un placeholder y la calificación solo cuando existe', () => {
    const fixture = createCard({
      ...baseHotel,
      name: 'Hotel Pacífico',
      rating: 4.5,
      reviewCount: 12,
    });

    const placeholder = fixture.nativeElement.querySelector(
      '.hotel-card__placeholder',
    ) as HTMLElement;
    expect(placeholder).not.toBeNull();
    expect(placeholder.textContent).toContain('H');
    expect(fixture.nativeElement.textContent).toContain('4.5 / 5');
    expect(fixture.nativeElement.textContent).toContain('12 reseñas');
    expect(fixture.nativeElement.querySelector('.hotel-card__image')).toBeNull();
  });
});
