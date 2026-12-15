import type { Routes } from '@angular/router';

/** Rutas de la experiencia pública; se montan bajo el layout público. */
export const PUBLIC_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'NTS Hoteles',
    loadComponent: () =>
      import('./home/pages/home/home.component').then((m) => m.HomeComponent),
  },
  {
    path: 'hotels',
    title: 'Hoteles · NTS Hoteles',
    loadComponent: () =>
      import('./hotel-catalog/pages/hotel-catalog/hotel-catalog.component').then(
        (m) => m.HotelCatalogComponent,
      ),
  },
  {
    path: 'hotels/:id',
    title: 'Detalle del hotel · NTS Hoteles',
    loadComponent: () =>
      import('./hotel-detail/pages/hotel-detail/hotel-detail.component').then(
        (m) => m.HotelDetailComponent,
      ),
  },
];
