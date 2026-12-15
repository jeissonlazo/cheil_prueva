import { CdkMenuModule } from '@angular/cdk/menu';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { AuthStore } from '../../../core/auth/auth.store';
import { AuthService } from '../../../core/auth/services/auth.service';

@Component({
  selector: 'app-user-menu',
  imports: [CdkMenuModule, RouterLink, RouterLinkActive, HlmBadgeImports],
  templateUrl: './user-menu.component.html',
  styleUrl: './user-menu.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserMenuComponent {
  protected readonly store = inject(AuthStore);
  private readonly authService = inject(AuthService);

  protected readonly fullName = computed(() => {
    const user = this.store.user();
    return user ? `${user.firstName} ${user.lastName}`.trim() : '';
  });

  protected readonly initials = computed(() => {
    const user = this.store.user();
    if (!user) {
      return '';
    }
    return `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();
  });

  protected readonly roleLabel = computed(() =>
    this.store.isAdmin() ? 'Administrador' : 'Usuario',
  );

  protected logout(): void {
    this.authService.logout();
  }
}
