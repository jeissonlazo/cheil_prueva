import type { Routes } from '@angular/router';
import { authGuard } from './core/auth/guards/auth.guard';
import { roleGuard } from './core/auth/guards/role.guard';
import { AUTH_ROUTES } from './features/auth/auth.routes';

export const routes: Routes = [
  {
    path: '',
    title: 'NTS Hoteles',
    loadComponent: () =>
      import('./features/public/pages/landing/landing.component').then((m) => m.LandingComponent),
  },
  ...AUTH_ROUTES,
  {
    path: 'admin',
    title: 'Panel de administración · NTS Hoteles',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['ADMIN'] },
    loadComponent: () =>
      import('./features/admin/pages/admin-dashboard/admin-dashboard.component').then(
        (m) => m.AdminDashboardComponent,
      ),
  },
  { path: '**', redirectTo: '' },
];
