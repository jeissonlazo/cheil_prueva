import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { AuthStore } from '../auth/auth.store';
import { AuthService } from '../auth/services/auth.service';

/** Layout de la experiencia pública, independiente del layout administrativo. */
@Component({
  selector: 'app-public-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, HlmButtonImports],
  templateUrl: './public-layout.component.html',
  styleUrl: './public-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicLayoutComponent {
  protected readonly store = inject(AuthStore);
  private readonly authService = inject(AuthService);
  protected readonly currentYear = new Date().getFullYear();

  protected logout(): void {
    this.authService.logout();
  }
}
