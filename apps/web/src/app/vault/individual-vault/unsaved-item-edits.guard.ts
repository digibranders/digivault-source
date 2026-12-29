import { inject } from "@angular/core";
import { CanDeactivateFn } from "@angular/router";
import { firstValueFrom } from "rxjs";

import { AuthService } from "@bitwarden/common/auth/abstractions/auth.service";
import { AuthenticationStatus } from "@bitwarden/common/auth/enums/authentication-status";

import type { VaultComponent } from "./vault.component";

/**
 * Asks before leaving a vault page while the item in the panel beside it has unsaved edits. Never
 * asks on the way out of a locked or logged out vault, which must leave the page at once.
 */
export const unsavedItemEditsGuard: CanDeactivateFn<VaultComponent> = async (component) => {
  const authService = inject(AuthService);
  // Angular passes null when the component was already destroyed mid-navigation.
  if (component == null) {
    return true;
  }
  if ((await firstValueFrom(authService.activeAccountStatus$)) !== AuthenticationStatus.Unlocked) {
    return true;
  }
  return component.canLeave();
};
