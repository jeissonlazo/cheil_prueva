/** Servicios que el catálogo público expone como filtros (Fase 7). */
export const FILTERABLE_AMENITY_CODES = [
  'WIFI',
  'POOL',
  'BREAKFAST',
  'PARKING',
  'AIR_CONDITIONING',
] as const;

export type FilterableAmenityCode = (typeof FILTERABLE_AMENITY_CODES)[number];

/** Umbrales normalizados 0–10 para la puntuación de huéspedes. */
export const GUEST_SCORE_THRESHOLDS = [7, 8, 9] as const;

/** Categorías mínimas disponibles en el panel público. */
export const STAR_CATEGORY_THRESHOLDS = [5, 4, 3] as const;
