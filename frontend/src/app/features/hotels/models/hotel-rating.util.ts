/** Etiqueta cualitativa consistente para la escala 0–5 existente. */
export function hotelRatingLabel(rating: number | null): string | null {
  if (rating === null) {
    return null;
  }
  if (rating >= 4.5) {
    return 'Excepcional';
  }
  if (rating >= 4) {
    return 'Muy bueno';
  }
  if (rating >= 3.5) {
    return 'Bueno';
  }
  if (rating >= 3) {
    return 'Aceptable';
  }
  return 'Regular';
}

export function hotelReviewCountLabel(count: number): string {
  return count === 1 ? '1 reseña' : `${count} reseñas`;
}
