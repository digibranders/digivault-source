import { ChangeDetectionStrategy, Component, computed, input } from "@angular/core";

import { CipherViewLike } from "@bitwarden/common/vault/utils/cipher-view-like-utils";
import {
  BitCellComponent,
  BitCellDefDirective,
  BitCellLoadingDirective,
  BitColumnComponent,
  BitHeaderCellComponent,
  isAtOrLargerThanBreakpointSignal,
  SkeletonTextComponent,
  TableDef,
} from "@bitwarden/components";
import { I18nPipe } from "@bitwarden/ui-common";

import {
  DEFAULT_COPY_PRESENTATION,
  VaultItemsTableCopyPresentation,
} from "./vault-items-table-copy-presentation";
import { VaultItemsTableItemActionsComponent } from "./vault-items-table-item-actions.component";
import { VaultItemsTableRowAction } from "./vault-items-table-row-action";
import type { VaultItemsTableColumn } from "./vault-items-table.component";

/**
 * The trailing actions column for a vault items table, holding each row's
 * {@link VaultItemsTableItemActionsComponent}.
 *
 * Every control lives in `<bit-cell>`'s `end` slot. The cell's middle element is `flex-grow`,
 * so the end slot is pushed hard right, which anchors the overflow trigger to the same
 * position on every row no matter how many quick actions that row reveals, and keeps the
 * revealed strip inside this column's own track instead of overlaying its neighbor.
 */
@Component({
  selector: "vault-items-table-actions-column",
  templateUrl: "./vault-items-table-actions-column.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BitCellComponent,
    BitCellDefDirective,
    BitCellLoadingDirective,
    BitColumnComponent,
    BitHeaderCellComponent,
    I18nPipe,
    SkeletonTextComponent,
    VaultItemsTableItemActionsComponent,
  ],
})
export class VaultItemsTableActionsColumnComponent<C extends CipherViewLike> {
  /** The host table's definition, for typed `*bitCellDef` references. */
  readonly table = input.required<TableDef<C, VaultItemsTableColumn>>();

  /** The client's overflow menu actions, in display order. */
  readonly rowActions = input<VaultItemsTableRowAction<C>[]>([]);

  /** How the built-in Copy quick action presents itself. */
  readonly copyPresentation = input<VaultItemsTableCopyPresentation>(DEFAULT_COPY_PRESENTATION);

  /** Under this width the row keeps only its overflow menu. */
  private readonly wideWindow = isAtOrLargerThanBreakpointSignal("md");

  /**
   * Grid track for this column, sized to the widest set the current configuration can reveal.
   *
   * The `end` group is right-anchored, so it absorbs per-row variance (a row with no launchable
   * URI reveals one fewer button) without moving the overflow trigger, but only while the
   * content fits. Overflow pushes the whole group rightward and the trigger falls out of
   * alignment with every other row, so this slack is load-bearing, not cosmetic.
   *
   * Budget is 24px per button, 4px per gap, 8px cell padding each side, plus the 8px gap the
   * cell puts before its `end` group:
   * - collapsed, Launch + Copy + trigger: `3*24 + 2*4 + 16 + 8` = 104px.
   * - expanded, Launch + 3 copy buttons + trigger: `5*24 + 4*4 + 16 + 8` = 160px.
   * - phone, trigger only, since there is no pointer to reveal the rest: `24 + 16 + 8` = 48px.
   */
  protected readonly columnWidth = computed(() => {
    if (!this.wideWindow()) {
      return "48px";
    }
    return this.copyPresentation() === "expanded" ? "160px" : "104px";
  });
}
