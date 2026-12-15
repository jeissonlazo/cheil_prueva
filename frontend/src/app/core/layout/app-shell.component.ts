import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';

/** Layout de la aplicación: navbar superior fija y contenido de la ruta. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, NavbarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bg-muted/30 flex min-h-screen flex-col">
      <app-navbar />
      <div class="flex-1">
        <router-outlet />
      </div>
    </div>
  `,
})
export class AppShellComponent {}
