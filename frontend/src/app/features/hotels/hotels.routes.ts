import type { Routes } from '@angular/router';

export const HOTEL_ROUTES: Routes = [
  {
    path: '',
    title: 'Hoteles · Administración',
    loadComponent: () =>
      import('./pages/admin-hotels/admin-hotels.component').then((m) => m.AdminHotelsComponent),
  },
  {
    path: 'new',
    title: 'Crear hotel · Administración',
    loadComponent: () =>
      import('./pages/hotel-create/hotel-create.component').then((m) => m.HotelCreateComponent),
  },
  {
    path: ':id/edit',
    title: 'Editar hotel · Administración',
    loadComponent: () =>
      import('./pages/hotel-edit/hotel-edit.component').then((m) => m.HotelEditComponent),
  },
];
