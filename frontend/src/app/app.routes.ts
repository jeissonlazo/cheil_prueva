import type { Routes } from '@angular/router';
import { authGuard } from './core/auth/guards/auth.guard';
import { roleGuard } from './core/auth/guards/role.guard';
import { AUTH_ROUTES } from './features/auth/auth.routes';
import { HOTEL_ROUTES } from './features/hotels/hotels.routes';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./core/layout/app-shell.component').then((m) => m.AppShellComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'NTS Hoteles',
        loadComponent: () =>
          import('./features/public/pages/landing/landing.component').then(
            (m) => m.LandingComponent,
          ),
      },
      {
        path: 'admin',
        pathMatch: 'full',
        title: 'Panel de administración · NTS Hoteles',
        canActivate: [authGuard, roleGuard],
        data: { roles: ['ADMIN'] },
        loadComponent: () =>
          import('./features/admin/pages/admin-dashboard/admin-dashboard.component').then(
            (m) => m.AdminDashboardComponent,
          ),
      },
      {
        path: 'admin/hotels',
        canActivate: [authGuard, roleGuard],
        data: { roles: ['ADMIN'] },
        children: HOTEL_ROUTES,
      },
    ],
  },
  // Las pantallas de autenticación no muestran el navbar de la aplicación.
  ...AUTH_ROUTES,
  { path: '**', redirectTo: '' },
];
