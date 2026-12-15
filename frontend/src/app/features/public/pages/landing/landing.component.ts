import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { AuthStore } from '../../../../core/auth/auth.store';
import { AuthService } from '../../../../core/auth/services/auth.service';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, HlmBadgeImports, HlmButtonImports, HlmCardImports],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="min-h-screen bg-muted/30 p-4 sm:p-8">
      <header class="mx-auto flex max-w-5xl items-center justify-between gap-4">
        <span class="text-lg font-semibold tracking-tight">NTS Hoteles</span>

        <nav class="flex items-center gap-2">
          @if (store.isAuthenticated()) {
            <span hlmBadge variant="secondary">{{ store.user()?.role }}</span>
            <button hlmBtn type="button" variant="outline" (click)="logout()">
              Cerrar sesión
            </button>
          } @else {
            <a hlmBtn routerLink="/login">Iniciar sesión</a>
            <a hlmBtn variant="outline" routerLink="/register">Crear cuenta</a>
          }
        </nav>
      </header>

      <section class="mx-auto mt-10 grid max-w-5xl gap-6 md:grid-cols-2">
        <div hlmCard>
          <div hlmCardHeader>
            <span hlmBadge variant="outline" class="w-fit">Catálogo</span>
            <h1 hlmCardTitle class="text-2xl">Encuentra tu próximo hotel</h1>
            <p hlmCardDescription>
              El catálogo público con búsqueda y filtros por nombre y calificación se integrará en
              la siguiente fase.
            </p>
          </div>
        </div>

        <div hlmCard>
          <div hlmCardHeader>
            <h2 hlmCardTitle>Sesión</h2>
            @if (store.isAuthenticated()) {
              <p hlmCardDescription>
                Sesión iniciada como {{ store.user()?.email }}.
              </p>
            } @else {
              <p hlmCardDescription>No has iniciado sesión.</p>
            }
          </div>
          <div hlmCardContent class="flex flex-wrap gap-2">
            @if (store.isAuthenticated()) {
              @if (store.isAdmin()) {
                <a hlmBtn routerLink="/admin">Ir al panel de administración</a>
              }
              <button hlmBtn type="button" variant="outline" (click)="logout()">
                Cerrar sesión
              </button>
            } @else {
              <a hlmBtn routerLink="/login">Iniciar sesión</a>
              <a hlmBtn variant="outline" routerLink="/register">Crear cuenta</a>
            }
          </div>
        </div>
      </section>
    </main>
  `,
})
export class LandingComponent {
  protected readonly store = inject(AuthStore);
  private readonly authService = inject(AuthService);

  protected logout(): void {
    this.authService.logout();
  }
}
