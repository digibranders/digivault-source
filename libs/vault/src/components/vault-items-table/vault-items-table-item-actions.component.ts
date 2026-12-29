import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { firstValueFrom } from "rxjs";

import { PremiumBadgeComponent } from "@bitwarden/angular/billing/components/premium-badge";
import { AccountService } from "@bitwarden/common/auth/abstractions/account.service";
import { getUserId } from "@bitwarden/common/auth/services/account.service";
import { PremiumUpgradeNudgeService } from "@bitwarden/common/billing/abstractions/premium-upgrade-nudge.service";
import { FeatureFlag } from "@bitwarden/common/enums/feature-flag.enum";
import { ConfigService } from "@bitwarden/common/platform/abstractions/config/config.service";
import { PlatformUtilsService } from "@bitwarden/common/platform/abstractions/platform-utils.service";
import { CipherId } from "@bitwarden/common/types/guid";
import { CipherService } from "@bitwarden/common/vault/abstractions/cipher.service";
import {
  CipherViewLike,
  CipherViewLikeUtils,
} from "@bitwarden/common/vault/utils/cipher-view-like-utils";
import {
  IconButtonModule,
  IconModule,
  isAtOrLargerThanBreakpointSignal,
  MenuModule,
} from "@bitwarden/components";
import { I18nPipe } from "@bitwarden/ui-common";

import { ARCHIVE_NUDGE_OPTIONS } from "../../premium-upgrade-nudge-options";
import { VaultItemCopyActionsComponent } from "../item-copy-actions/item-copy-actions.component";

import {
  DEFAULT_COPY_PRESENTATION,
  VaultItemsTableCopyPresentation,
} from "./vault-items-table-copy-presentation";
import { VaultItemsTableRowAction } from "./vault-items-table-row-action";
import { VaultItemsTableRowContextMenuDirective } from "./vault-items-table-row-context-menu.directive";

/**
 * One item's buttons, for its row or its card, in two tiers:
 *
 * 1. **Built-in quick actions**: Launch and Copy, revealed on hover and focus.
 * 2. **The client-specific overflow menu**: always visible, built from {@link rowActions}. An
 *    action the client reports as `premiumGated` for the item renders the Upgrade badge instead of
 *    a plain button, and the menu item opens the upgrade prompt instead of running the action.
 */
@Component({
  selector: "vault-items-table-item-actions",
  templateUrl: "./vault-items-table-item-actions.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: "tw-flex tw-flex-nowrap tw-items-center tw-gap-1" },
  imports: [
    I18nPipe,
    IconButtonModule,
    IconModule,
    MenuModule,
    PremiumBadgeComponent,
    VaultItemCopyActionsComponent,
    VaultItemsTableRowContextMenuDirective,
  ],
})
export class VaultItemsTableItemActionsComponent<C extends CipherViewLike> {
  private readonly accountService = inject(AccountService);
  private readonly cipherService = inject(CipherService);
  private readonly configService = inject(ConfigService);
  private readonly platformUtilsService = inject(PlatformUtilsService);
  private readonly premiumUpgradeNudgeService = inject(PremiumUpgradeNudgeService);

  readonly cipher = input.required<C>();

  /** The client's overflow menu actions, in display order. */
  readonly rowActions = input<VaultItemsTableRowAction<C>[]>([]);

  /** How the built-in Copy quick action presents itself. */
  readonly copyPresentation = input<VaultItemsTableCopyPresentation>(DEFAULT_COPY_PRESENTATION);

  /** Gives the quick actions' space to the item's name until they show. Needs a `group/card`. */
  readonly inCard = input(false, { transform: booleanAttribute });

  protected readonly CipherViewLikeUtils = CipherViewLikeUtils;

  /** Under this width the item keeps only its overflow menu. */
  protected readonly wideWindow = isAtOrLargerThanBreakpointSignal("md");

  protected readonly featureBasedUpgradePaths = toSignal(
    this.configService.getFeatureFlag$(FeatureFlag.PM42214_FeatureBasedUpgradePaths),
    { initialValue: false },
  );

  /** Whether Copy renders one button per field rather than a single button with a menu. */
  protected readonly expandedCopy = computed(() => this.copyPresentation() === "expanded");

  /**
   * Hides the quick actions until the item is hovered or contains focus, and pins them open while
   * one of their menus is expanded (a menu moves focus into an overlay outside the item, so
   * `:focus-visible` no longer matches here). `group/row` is provided by `bit-row` for exactly this
   * purpose.
   */
  protected readonly quickActionsClass = computed(
    () =>
      "tw-flex-nowrap tw-items-center tw-gap-1" +
      (this.inCard()
        ? " tw-hidden group-hover/card:tw-flex group-has-[:focus-visible]/card:tw-flex" +
          " [&:has([aria-expanded='true'])]:tw-flex"
        : " tw-flex tw-opacity-0 tw-transition-opacity tw-pointer-events-none" +
          " group-hover/row:tw-opacity-100 group-hover/row:tw-pointer-events-auto" +
          " group-has-[:focus-visible]/row:tw-opacity-100" +
          " group-has-[:focus-visible]/row:tw-pointer-events-auto" +
          " [&:has([aria-expanded='true'])]:tw-opacity-100" +
          " [&:has([aria-expanded='true'])]:tw-pointer-events-auto"),
  );

  /** The actions visible for the item, honouring each action's optional `show` predicate. */
  protected readonly visibleActions = computed(() =>
    this.rowActions().filter((action) => action.show?.(this.cipher()) ?? true),
  );

  protected handleAction(action: VaultItemsTableRowAction<C>): void {
    void action.run(this.cipher());
  }

  protected async onArchiveUpgrade(): Promise<void> {
    await this.premiumUpgradeNudgeService.hasPremiumOrShowUpgradeNudge(ARCHIVE_NUDGE_OPTIONS);
  }

  /**
   * Opens the item's launch URI, recording the launch first so "last launched" ordering stays
   * accurate. Delegates the open to `PlatformUtilsService` rather than `window.open` so each
   * client (web tab, Electron shell) handles it natively.
   */
  protected async launch(): Promise<void> {
    const cipher = this.cipher();
    const uri = CipherViewLikeUtils.getLaunchUri(cipher);
    if (!uri) {
      return;
    }

    if (cipher.id) {
      const userId = await firstValueFrom(this.accountService.activeAccount$.pipe(getUserId));
      await this.cipherService.updateLastLaunchedDate(cipher.id as CipherId, userId);
    }

    this.platformUtilsService.launchUri(uri);
  }
}
