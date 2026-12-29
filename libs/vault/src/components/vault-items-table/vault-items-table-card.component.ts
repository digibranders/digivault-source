import { ChangeDetectionStrategy, Component, computed, inject, input } from "@angular/core";

import { IconComponent as VaultIconComponent } from "@bitwarden/angular/vault/components/icon.component";
import { I18nService } from "@bitwarden/common/platform/abstractions/i18n.service";
import { CipherType } from "@bitwarden/common/vault/enums";
import {
  CipherViewLike,
  CipherViewLikeUtils,
} from "@bitwarden/common/vault/utils/cipher-view-like-utils";
import { CheckboxModule, TableSelectionModel } from "@bitwarden/components";
import { I18nPipe } from "@bitwarden/ui-common";

import { TableRowNameDirective } from "../../directives/table-row-name.directive";
import { isRowActivationClick } from "../../utils/row-activation";

import { VaultItemsTableItemActionsComponent } from "./vault-items-table-item-actions.component";
import { VaultItemsTableRowAction } from "./vault-items-table-row-action";

/**
 * One item in the vault list's card view: its icon, name, username and buttons. The icon gives way
 * to the checkbox on hover and once selected.
 */
@Component({
  selector: "vault-items-table-card",
  templateUrl: "./vault-items-table-card.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: "group",
    "data-item-menu-area": "",
    "[attr.aria-label]": "cipher().name",
    "[class]": "hostClass()",
    "(click)": "onClick($event)",
  },
  imports: [
    CheckboxModule,
    I18nPipe,
    TableRowNameDirective,
    VaultIconComponent,
    VaultItemsTableItemActionsComponent,
  ],
})
export class VaultItemsTableCardComponent<C extends CipherViewLike> {
  private readonly i18nService = inject(I18nService);

  readonly cipher = input.required<C>();
  readonly selection = input.required<TableSelectionModel<C>>();
  readonly rowActions = input<VaultItemsTableRowAction<C>[]>([]);

  /** Whether the item is open in the panel beside the list. */
  readonly open = input(false);

  /** Runs when the card is activated. Omit to render the name as plain text. */
  readonly itemAction = input<(item: C) => void | Promise<void>>();

  protected readonly selected = computed(() => this.selection().isSelected(this.cipher()));

  /** What shows under the name. */
  protected readonly detail = computed(() => {
    const cipher = this.cipher();
    return (
      CipherViewLikeUtils.subtitle(cipher, this.i18nService) ||
      (CipherViewLikeUtils.getType(cipher) === CipherType.Login
        ? this.i18nService.t("noUsername")
        : undefined)
    );
  });

  protected readonly hostClass = computed(
    () =>
      "tw-group/card tw-flex tw-h-12 tw-min-w-0 tw-items-center tw-gap-2 tw-rounded-lg tw-border" +
      " tw-border-solid tw-px-2 hover:tw-bg-bg-hover has-[:focus-visible]:tw-ring-2" +
      " has-[:focus-visible]:tw-ring-border-focus" +
      (this.selected() || this.open()
        ? " tw-border-spark tw-bg-bg-brand-softer"
        : " tw-border-border-base tw-bg-bg-primary") +
      (this.itemAction() ? " tw-cursor-pointer" : ""),
  );

  /** Pointer-only, as on a row: the keyboard and assistive-tech path is the name button. */
  protected onClick(event: MouseEvent): void {
    if (isRowActivationClick(event)) {
      void this.itemAction()?.(this.cipher());
    }
  }
}
