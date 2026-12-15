import type { Routes } from '@angular/router';

export const AUTH_ROUTES: Routes = [
  {
    path: 'login',
    title: 'Iniciar sesión · NTS Hoteles',
    loadComponent: () => import('./pages/login/login.component').then((m) => m.LoginComponent),
  },
];
