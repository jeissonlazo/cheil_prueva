import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HotelRatingComponent } from './hotel-rating.component';

describe('HotelRatingComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HotelRatingComponent],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function create(rating: number | null, reviewCount = 0) {
    const fixture = TestBed.createComponent(HotelRatingComponent);
    fixture.componentRef.setInput('rating', rating);
    fixture.componentRef.setInput('reviewCount', reviewCount);
    fixture.detectChanges();
    return fixture;
  }

  it('muestra estrellas, etiqueta y número de reseñas', () => {
    const text = create(4.5, 12).nativeElement.textContent as string;

    expect(text).toContain('4.5');
    expect(text).toContain('Excepcional');
    expect(text).toContain('12 reseñas');
    expect(text).not.toContain('/ 5');
  });

  it('usa singular, etiquetas cualitativas y el estado sin reseñas', () => {
    expect(create(4, 1).nativeElement.textContent).toContain('Muy bueno');
    expect(create(4, 1).nativeElement.textContent).toContain('1 reseña');
    expect(create(3.5).nativeElement.textContent).toContain('Bueno');
    expect(create(null, 0).nativeElement.textContent).toContain('Sin reseñas');
  });
});
