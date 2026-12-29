import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from "@angular/core";

import { IconComponent as VaultIconComponent } from "@bitwarden/angular/vault/components/icon.component";
import { CipherViewLike } from "@bitwarden/common/vault/utils/cipher-view-like-utils";
import {
  CheckboxModule,
  DialogService,
  HoverRevealContainerDirective,
  HoverRevealDirective,
  IconButtonModule,
  IconModule,
  MenuModule,
  TableSelectionModel,
} from "@bitwarden/components";
import { I18nPipe } from "@bitwarden/ui-common";

import { MyFolderActionsService } from "../../services/my-folder-actions.service";
import { NO_FOLDER } from "../../utils/vault-filter-predicates";
import { AddEditFolderDialogComponent } from "../add-edit-folder-dialog/add-edit-folder-dialog.component";

import { FOLDER_INDENT, VaultFolderBlock } from "./vault-items-table-grouping";

/**
 * Marks a drag as vault items. It carries no data: the table holds on to the items itself, so
 * nothing about them reaches a page or app they are dropped on by mistake.
 */
export const VAULT_ITEMS_DRAG_TYPE = "application/x-vault-items";

/** How many of a closed folder's items show as icons on its heading. */
const PREVIEW_COUNT = 7;

/** A folder's heading in the vault list: opens and closes it, selects it, and takes dropped items. */
@Component({
  selector: "vault-items-table-folder-heading",
  templateUrl: "./vault-items-table-folder-heading.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CheckboxModule,
    HoverRevealContainerDirective,
    HoverRevealDirective,
    I18nPipe,
    IconButtonModule,
    IconModule,
    MenuModule,
    VaultIconComponent,
  ],
})
export class VaultItemsTableFolderHeadingComponent<C extends CipherViewLike> {
  private readonly dialogService = inject(DialogService);
  private readonly folderActions = inject(MyFolderActionsService);

  readonly folder = input.required<VaultFolderBlock<C>>();
  readonly selection = input.required<TableSelectionModel<C>>();

  /** Whether this is the copy held at the top of the list while the folder scrolls past. */
  readonly pinned = input(false);

  /** Whether the host can add an item straight into a folder. */
  readonly canAdd = input(false);

  /** Asks to open or close the folder. */
  readonly openChange = output<boolean>();

  /** Asks to open or close every folder inside this one. */
  readonly innerOpenChange = output<boolean>();

  /** Asks for a new item in the folder. */
  readonly add = output<void>();

  /** The dragged items were dropped here. */
  readonly itemsDrop = output<void>();

  /** Whether the dragged items are over the heading. */
  protected readonly dropping = signal(false);

  /** Whether this heads a real folder, which has things to do to it, rather than "No folder". */
  protected readonly real = computed(() => this.folder().folderId !== NO_FOLDER);

  protected readonly indent = computed(() => this.folder().path.length * FOLDER_INDENT);

  protected readonly preview = computed(() => this.folder().items.slice(0, PREVIEW_COUNT));

  private readonly selectable = computed(() =>
    this.folder().items.filter((item) => this.selection().isSelectable(item)),
  );

  private readonly selectedCount = computed(() => {
    const selected = new Set(this.selection().selected());
    return this.selectable().filter((item) => selected.has(item)).length;
  });

  protected readonly canSelect = computed(() => this.selectable().length > 0);

  protected readonly allSelected = computed(
    () => this.canSelect() && this.selectedCount() === this.selectable().length,
  );

  protected readonly someSelected = computed(() => this.selectedCount() > 0 && !this.allSelected());

  protected toggleSelected(): void {
    if (this.allSelected()) {
      this.selection().deselect(...this.selectable());
    } else {
      this.selection().select(...this.selectable());
    }
  }

  /** Accepts the drag, which the browser refuses unless its default is prevented. */
  protected onDragOver(event: DragEvent): void {
    if (event.dataTransfer?.types.includes(VAULT_ITEMS_DRAG_TYPE)) {
      event.preventDefault();
      this.dropping.set(true);
    }
  }

  /** Ignores the drag moving onto something inside the heading. */
  protected onDragLeave(event: DragEvent): void {
    const heading = event.currentTarget;
    const entered = event.relatedTarget;
    if (!(heading instanceof Node && entered instanceof Node && heading.contains(entered))) {
      this.dropping.set(false);
    }
  }

  protected onDrop(event: DragEvent): void {
    if (this.dropping()) {
      event.preventDefault();
      this.dropping.set(false);
      this.itemsDrop.emit();
    }
  }

  protected addFolderInside(): void {
    AddEditFolderDialogComponent.open(this.dialogService, {
      parentFolderId: this.folder().folderId,
    });
  }

  protected async edit(): Promise<void> {
    await this.folderActions.edit(this.folder().folderId);
  }

  protected async delete(): Promise<void> {
    const { folderId, name } = this.folder();
    await this.folderActions.delete({ id: folderId, displayName: name });
  }
}
