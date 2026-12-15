import type { Routes } from '@angular/router';
import { authGuard } from './core/auth/guards/auth.guard';
import { roleGuard } from './core/auth/guards/role.guard';
import { AUTH_ROUTES } from './features/auth/auth.routes';
import { HOTEL_ROUTES } from './features/hotels/hotels.routes';
import { PUBLIC_ROUTES } from './features/public/public.routes';

export const routes: Routes = [
  // La experiencia pública tiene su propio layout, sin navbar ni shell administrativo.
  {
    path: '',
    loadComponent: () =>
      import('./core/layout/public-layout.component').then((m) => m.PublicLayoutComponent),
    children: PUBLIC_ROUTES,
  },
  // El panel administrativo conserva su layout y sus guards.
  {
    path: 'admin',
    loadComponent: () =>
      import('./core/layout/app-shell.component').then((m) => m.AppShellComponent),
    canActivate: [authGuard, roleGuard],
    data: { roles: ['ADMIN'] },
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Panel de administración · NTS Hoteles',
        loadComponent: () =>
          import('./features/admin/pages/admin-dashboard/admin-dashboard.component').then(
            (m) => m.AdminDashboardComponent,
          ),
      },
      {
        path: 'hotels',
        children: HOTEL_ROUTES,
      },
    ],
  },
  // Las pantallas de autenticación no muestran el layout público ni el administrativo.
  ...AUTH_ROUTES,
  { path: '**', redirectTo: '' },
];
