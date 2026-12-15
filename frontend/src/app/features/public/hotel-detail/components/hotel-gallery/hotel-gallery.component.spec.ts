import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { HotelPhoto } from '../../../../hotels/models/hotel-photo.model';
import { HotelGalleryComponent } from './hotel-gallery.component';

const photos: HotelPhoto[] = [
  {
    id: 'photo-2',
    url: 'https://res.cloudinary.com/demo/image/upload/secundaria.jpg',
    altText: 'Fachada',
    isPrimary: false,
    sortOrder: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'photo-1',
    url: 'https://res.cloudinary.com/demo/image/upload/principal.jpg',
    altText: 'Piscina',
    isPrimary: true,
    sortOrder: 3,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'photo-3',
    url: 'https://res.cloudinary.com/demo/image/upload/habitacion.jpg',
    altText: 'Habitación',
    isPrimary: false,
    sortOrder: 2,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

describe('HotelGalleryComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HotelGalleryComponent] }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('prioriza la foto principal y permite cambiar de fotografía', () => {
    const fixture = TestBed.createComponent(HotelGalleryComponent);
    fixture.componentRef.setInput('photos', photos);
    fixture.detectChanges();

    const mainImage = fixture.nativeElement.querySelector(
      '.hotel-gallery__main-image',
    ) as HTMLImageElement;
    expect(mainImage.getAttribute('src')).toContain('principal.jpg');
    expect(mainImage.getAttribute('alt')).toBe('Piscina');

    const thumbnails = fixture.nativeElement.querySelectorAll(
      '.hotel-gallery__thumb',
    ) as NodeListOf<HTMLButtonElement>;
    expect(thumbnails.length).toBe(3);
    expect(thumbnails[0].getAttribute('aria-label')).toBe('Ver fotografía 1');
    expect(thumbnails[0].getAttribute('aria-pressed')).toBe('true');

    thumbnails[1].click();
    fixture.detectChanges();

    const updatedImage = fixture.nativeElement.querySelector(
      '.hotel-gallery__main-image',
    ) as HTMLImageElement;
    expect(updatedImage.getAttribute('src')).toContain('secundaria.jpg');
    expect(updatedImage.getAttribute('alt')).toBe('Fachada');
    expect(
      fixture.nativeElement.querySelectorAll('.hotel-gallery__thumb')[1].getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('muestra el estado vacío si el hotel no tiene fotografías', () => {
    const fixture = TestBed.createComponent(HotelGalleryComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Galería no disponible');
    expect(fixture.nativeElement.querySelector('.hotel-gallery__main-image')).toBeNull();
  });
});
