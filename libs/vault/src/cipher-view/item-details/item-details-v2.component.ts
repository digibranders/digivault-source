import { NgComponentOutlet } from "@angular/common";
import { ChangeDetectionStrategy, Component, computed, inject, input } from "@angular/core";

import { CollectionView } from "@bitwarden/common/admin-console/models/collections";
import { Organization } from "@bitwarden/common/admin-console/models/domain/organization";
import { I18nService } from "@bitwarden/common/platform/abstractions/i18n.service";
import { CipherView } from "@bitwarden/common/vault/models/view/cipher.view";
import { FolderView } from "@bitwarden/common/vault/models/view/folder.view";
import { I18nPipe } from "@bitwarden/ui-common";

import { ITEM_DETAILS_BADGE, ItemDetailsBadge } from "../../tokens/item-details-badge.token";
import { sharedFolderDisplayName } from "../../utils/shared-folder-name";

/** One line of the section: where the item is kept, or the words that say it is not. */
interface ItemDetailsRow {
  labelKey: string;
  value: string | undefined;
  emptyKey: string;
}

/** Where the item is kept: its vault, shared folders and folder. The host shows the item's name. */
@Component({
  selector: "app-item-details-v2",
  templateUrl: "item-details-v2.component.html",
  imports: [I18nPipe, NgComponentOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemDetailsV2Component {
  private readonly i18nService = inject(I18nService);

  /** Optional host-provided badge above the rows; null when unprovided. */
  protected readonly badgeComponent: ItemDetailsBadge | null = inject(ITEM_DETAILS_BADGE, {
    optional: true,
  });

  readonly hideOwner = input<boolean>(false);
  /** Whether the item is open in the Admin Console. Relayed to the badge. */
  readonly isAdminConsole = input(false);
  readonly cipher = input.required<CipherView>();
  readonly organization = input<Organization | undefined>();
  readonly folder = input<FolderView | undefined>();
  readonly collections = input<CollectionView[] | undefined>();

  protected readonly rows = computed((): ItemDetailsRow[] => {
    const cipher = this.cipher();
    const rows: ItemDetailsRow[] = [];

    if (!this.hideOwner()) {
      rows.push({
        labelKey: "vault",
        value: cipher.organizationId ? this.organization()?.name : this.i18nService.t("myVault"),
        emptyKey: "unknown",
      });
    }

    const collections = cipher.collectionIds?.length ? (this.collections() ?? []) : [];
    rows.push({
      labelKey: "sharedFolders",
      value: collections.length
        ? collections.map((c) => sharedFolderDisplayName(c, this.i18nService)).join(", ")
        : undefined,
      emptyKey: "notInSharedFolder",
    });

    // Folders are private to a member, so the Admin Console has none to show.
    if (!this.isAdminConsole()) {
      rows.push({
        labelKey: "myFolder",
        value: cipher.folderId ? this.folder()?.name : undefined,
        emptyKey: "noneFolder",
      });
    }

    return rows;
  });
}
