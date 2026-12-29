import { Injectable, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { map } from "rxjs";

import { LogService } from "@bitwarden/common/platform/abstractions/log.service";
import { StateProvider, UserKeyDefinition, VAULT_SETTINGS_DISK } from "@bitwarden/state";

export const VaultItemsLayout = Object.freeze({
  List: "list",
  Cards: "cards",
} as const);
export type VaultItemsLayout = (typeof VaultItemsLayout)[keyof typeof VaultItemsLayout];

/** How a user last left the vault list. Holds folder ids only, never names. */
export type VaultItemsViewChoices = {
  readonly layout?: VaultItemsLayout;
  readonly grouped?: boolean;
  /** Missing until the user opens or closes a folder. */
  readonly openFolders?: string[];
};

export const VAULT_ITEMS_VIEW = new UserKeyDefinition<VaultItemsViewChoices>(
  VAULT_SETTINGS_DISK,
  "vaultItemsView",
  {
    deserializer: (choices) => choices,
    // A display preference, not session data: it outlives lock and logout.
    clearOn: [],
  },
);

/** Remembers how each user likes the vault list shown, on this device. */
@Injectable({ providedIn: "root" })
export class VaultItemsViewService {
  private readonly logService = inject(LogService);
  private readonly state = inject(StateProvider).getActive(VAULT_ITEMS_VIEW);

  /** Empty for a user who has changed nothing. */
  readonly choices = toSignal(this.state.state$.pipe(map((choices) => choices ?? {})), {
    initialValue: {} as VaultItemsViewChoices,
  });

  update(change: VaultItemsViewChoices): void {
    this.state
      .update((choices) => ({ ...choices, ...change }))
      .catch((e: unknown) => this.logService.error(e));
  }
}
