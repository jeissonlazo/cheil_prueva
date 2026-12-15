import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { AuthStore } from '../../../../core/auth/auth.store';
import { AuthService } from '../../../../core/auth/services/auth.service';

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink, HlmBadgeImports, HlmButtonImports, HlmCardImports],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="min-h-screen bg-muted/30 p-4 sm:p-8">
      <div class="mx-auto max-w-5xl space-y-6">
        <header class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 class="text-2xl font-semibold tracking-tight">Panel de administración</h1>
            <p class="text-muted-foreground text-sm">
              La gestión de hoteles se integrará en la siguiente fase.
            </p>
          </div>

          <div class="flex items-center gap-2">
            <span hlmBadge variant="secondary">{{ store.user()?.role }}</span>
            <a hlmBtn variant="outline" routerLink="/">Inicio</a>
            <button hlmBtn type="button" variant="destructive" (click)="logout()">
              Cerrar sesión
            </button>
          </div>
        </header>

        <div hlmCard>
          <div hlmCardHeader>
            <h2 hlmCardTitle>Bienvenido, {{ store.user()?.firstName }}</h2>
            <p hlmCardDescription>{{ store.user()?.email }}</p>
          </div>
          <div hlmCardContent class="flex flex-wrap gap-2">
            <a hlmBtn routerLink="/admin/hotels">Gestionar hoteles</a>
            <p class="text-muted-foreground w-full text-sm">
              Ruta protegida: solo usuarios con rol ADMIN pueden ver este contenido.
            </p>
          </div>
        </div>
      </div>
    </main>
  `,
})
export class AdminDashboardComponent {
  protected readonly store = inject(AuthStore);
  private readonly authService = inject(AuthService);

  protected logout(): void {
    this.authService.logout();
  }
}
