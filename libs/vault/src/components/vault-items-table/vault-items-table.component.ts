import { NgComponentOutlet } from "@angular/common";
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  isDevMode,
  linkedSignal,
  output,
  signal,
  Signal,
  TrackByFunction,
  untracked,
  viewChild,
} from "@angular/core";
import { toObservable, toSignal } from "@angular/core/rxjs-interop";
import { Router } from "@angular/router";
import { asapScheduler, catchError, map, observeOn, of, Subject, switchMap, take } from "rxjs";

import { IconComponent as VaultIconComponent } from "@bitwarden/angular/vault/components/icon.component";
import { CollectionView } from "@bitwarden/common/admin-console/models/collections";
import { Organization } from "@bitwarden/common/admin-console/models/domain/organization";
import { getNestedCollectionTree } from "@bitwarden/common/admin-console/utils/collection-utils";
import { AccountService } from "@bitwarden/common/auth/abstractions/account.service";
import { AvatarService } from "@bitwarden/common/auth/abstractions/avatar.service";
import { I18nService } from "@bitwarden/common/platform/abstractions/i18n.service";
import { Utils } from "@bitwarden/common/platform/misc/utils";
import { CipherId, CollectionId, OrganizationId } from "@bitwarden/common/types/guid";
import { CipherType } from "@bitwarden/common/vault/enums";
import { TreeNode } from "@bitwarden/common/vault/models/domain/tree-node";
import { FolderView } from "@bitwarden/common/vault/models/view/folder.view";
import { DIALOG_CIPHER_MENU_ITEMS } from "@bitwarden/common/vault/types/cipher-menu-items";
import {
  CipherViewLike,
  CipherViewLikeUtils,
} from "@bitwarden/common/vault/utils/cipher-view-like-utils";
import { getNestedFolderTree } from "@bitwarden/common/vault/utils/folder-utils";
import {
  RestrictedCipherAction,
  RestrictedCipherPolicy,
} from "@bitwarden/common/vault/utils/restricted-cipher-policy";
import {
  BitCellComponent,
  BitCellDefDirective,
  BitColumnComponent,
  BitHeaderCellComponent,
  BitTableBlocksDirective,
  BitTableToolbarComponent,
  BitTableV2Component,
  ButtonModule,
  defineTable,
  FilterMenuModule,
  FilterOptionNode,
  getAvatarDefaultColor,
  IconModule,
  IconTileOptions,
  isAtOrLargerThanBreakpointSignal,
  LinkModule,
  observedWidth,
  PopoverService,
  SearchModule,
  SelectionConfig,
  SortFn,
  TableArrange,
  TableRowRange,
  TableSelectionModel,
  ToggleGroupModule,
} from "@bitwarden/components";
import { I18nPipe } from "@bitwarden/ui-common";

import { TableRowNameDirective } from "../../directives/table-row-name.directive";
import { orgIconTile, personalIconTile } from "../../models/vault-icon-tile";
import {
  ALL_ITEMS_SCOPE,
  VaultScope,
  VaultScopeType,
  vaultScopeCommands,
} from "../../models/vault-scope";
import { VAULT_BASE_ROUTE } from "../../routing/vault-base-route";
import { VaultBatchBarService } from "../../services/vault-batch-bar.service";
import { VaultFolderMoveService } from "../../services/vault-folder-move.service";
import {
  VAULT_ITEM_COLUMN,
  VaultItemColumn,
  VaultItemColumnScope,
} from "../../tokens/vault-item-column.token";
import {
  VAULT_ITEM_FILTER,
  VaultItemFilter,
  VaultItemFilterOption,
} from "../../tokens/vault-item-filter.token";
import { isRowActivationClick } from "../../utils/row-activation";
import { sharedFolderDisplayName, sharedFolderName } from "../../utils/shared-folder-name";
import {
  folderValues,
  idString,
  matchesFavorite,
  matchesFolder,
  matchesMyItems,
  matchesSharedFolder,
  matchesType,
  matchesVault,
  MY_VAULT,
  NO_FOLDER,
  sharedFolderValues,
} from "../../utils/vault-filter-predicates";
import { CoachmarkComponent } from "../coachmark/coachmark.component";
import { CoachmarkService } from "../coachmark/coachmark.service";
import { EmptyVaultComponent } from "../empty-vault/empty-vault.component";
import { VaultItem } from "../vault-item";
import {
  BULK_BAR_CLEARANCE,
  VAULT_TABLE_MIN_HEIGHT,
  VAULT_TABLE_ROW_HEIGHT,
} from "../vault-table-sizing";

import { VaultItemsTableActionsColumnComponent } from "./vault-items-table-actions-column.component";
import { VaultItemsTableCardComponent } from "./vault-items-table-card.component";
import {
  DEFAULT_COPY_PRESENTATION,
  VaultItemsTableCopyPresentation,
} from "./vault-items-table-copy-presentation";
import {
  VAULT_FILTER_KEYS,
  VAULT_RESERVED_FILTER_KEYS,
  type VaultItemsTableFilters,
} from "./vault-items-table-filter-keys";
import {
  VAULT_ITEMS_DRAG_TYPE,
  VaultItemsTableFolderHeadingComponent,
} from "./vault-items-table-folder-heading.component";
import {
  cardStrips,
  FOLDER_INDENT,
  folderDepths,
  folderIds,
  groupByFolder,
  VaultFolderBlock,
  VaultItemsBlock,
} from "./vault-items-table-grouping";
import { VaultItemsTableRowAction } from "./vault-items-table-row-action";
import { cipherSearchMatches } from "./vault-items-table-search";
import { VaultItemsLayout, VaultItemsViewService } from "./vault-items-view.service";

/** The `queryParam` namespace shared by every filter chip in the vault table. */
export const VAULT_FILTER_NAMESPACE = "vault";

/**
 * Upper bound on selected rows, matching the legacy `vault-items.component` cap. Applied to the
 * selection itself, since capping a downstream view lets a bulk delete silently skip checked rows.
 */
export const MAX_SELECTION_COUNT = 500;

export {
  VAULT_FILTER_KEYS,
  VAULT_RESERVED_FILTER_KEYS,
  type VaultItemsTableFilters,
} from "./vault-items-table-filter-keys";

/**
 * Every built-in column, in display order. Doubles as the default column set — which of them
 * actually render is narrowed from here per the rows on hand, see {@link
 * VaultItemsTableComponent.visibleColumns}. A host-provided column (`VAULT_ITEM_COLUMN`) is not
 * listed; it renders before `actions`.
 */
export const VAULT_COLUMNS = Object.freeze([
  "name",
  "username",
  "vault",
  "sharedFolders",
  "website",
  "myFolders",
  "actions",
] as const);

/** Passed as `defineTable`'s second type parameter. */
export type VaultItemsTableColumn = (typeof VAULT_COLUMNS)[number];

/**
 * The host-provided column's ID, or `undefined` when no host provides one. Throws in dev mode when
 * the ID matches a built-in column.
 */
function itemColumnKey(column: VaultItemColumn | null): VaultItemsTableColumn | undefined {
  if (column == null) {
    return undefined;
  }
  if (isDevMode() && (VAULT_COLUMNS as readonly string[]).includes(column.key)) {
    throw new Error(`VAULT_ITEM_COLUMN key "${column.key}" matches a built-in vault table column.`);
  }
  // The one cast that admits the provider's ID: `VaultItemsTableColumn` stays a closed union of
  // the built-in IDs, so a typo in one of them still fails to compile.
  return column.key as VaultItemsTableColumn;
}

/**
 * The contributed filter's selection key, or `null` when no host provides one. A key the table uses
 * itself is also `null` (no chip, no filtering), and throws in dev mode.
 */
function contributedFilterKey(filter: VaultItemFilter | null): string | null {
  if (filter == null) {
    return null;
  }
  if (VAULT_RESERVED_FILTER_KEYS.has(filter.key)) {
    if (isDevMode()) {
      throw new Error(`VAULT_ITEM_FILTER key "${filter.key}" is reserved by the vault table.`);
    }
    return null;
  }
  return filter.key;
}

/**
 * The `filterValues` key `bit-table-v2` reserves for a projected `bit-search` (its module-private
 * `SEARCH_FILTER_KEY`). Mirrored here so the empty state's Clear all can skip it and clear chip
 * filters only, matching the toolbar's own `clearAll()`.
 */
const SEARCH_FILTER_KEY = "search";

/**
 * Every cipher type the Type chip offers when a client doesn't narrow the list, in the order the
 * new item dialog lists them. Derived from {@link DIALOG_CIPHER_MENU_ITEMS} so the two stay in
 * step as types are added.
 */
const ALL_CIPHER_TYPES: CipherType[] = DIALOG_CIPHER_MENU_ITEMS.map((item) => item.type);

/**
 * i18n key per cipher type, for the Type chip's options — taken from the same menu items
 * {@link ALL_CIPHER_TYPES} is built from, so a type and its label come from one place.
 *
 * Those items cover every {@link CipherType}, so the lookup in {@link
 * VaultItemsTableComponent.cipherTypeLabel} always resolves.
 */
const CIPHER_TYPE_LABELS = new Map<CipherType, string>(
  DIALOG_CIPHER_MENU_ITEMS.map((item) => [item.type, item.labelKey]),
);

/**
 * The shared vault items list: a cipher-only table on `bit-table-v2` with its own search and
 * filter chips, sorting, selection, and row actions.
 *
 * Hosting it means supplying the rows (`ciphers`, plus the `folders`, `collections`, and
 * `organizations` their columns and chips resolve names from), a `rowActions` set, and an `action`
 * handler. The table builds no domain events and never navigates, so each client stays in control
 * of what its actions mean.
 *
 * Everything else follows from the rows: which filter chips and columns apply, which cipher types
 * the Type chip offers, and every faceted count. A host narrows `ciphers` and the table adjusts.
 *
 * `ciphers` needs no ordering — the table sorts by name itself and keeps that as the tiebreak
 * behind every other column. See {@link sortedCiphers}.
 *
 * The toolbar's search goes through `SearchService`, so it matches on everything a client's own
 * vault search does — name, subtitle, login URIs, notes, and item id, diacritic-insensitively —
 * and honors `>`-prefixed lunr queries. See {@link cipherSearchMatches}.
 *
 * Project page-level buttons into the toolbar with `slot="toolbar"`.
 *
 * Selection is always on. Hosts wanting bulk actions provide `VaultBatchBarService` and render
 * `<bit-vault-batch-action>`; the table registers its selection as that service's source (see
 * {@link registerSelection}). Without the service it is a plain selectable list.
 *
 * @typeParam C - The cipher shape, either `CipherView` or the lighter `CipherListView`.
 *
 * @example
 * ```html
 * <vault-items-table
 *   [ciphers]="ciphers()"
 *   [rowActions]="rowActions()"
 *   [folders]="folders()"
 *   [collections]="collections()"
 *   [organizations]="organizations()"
 *   [itemAction]="viewCipher"
 * >
 *   <button slot="toolbar" bitButton buttonType="primary" type="button">Add</button>
 * </vault-items-table>
 * <bit-vault-batch-action />
 * ```
 */
@Component({
  selector: "vault-items-table",
  templateUrl: "./vault-items-table.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: "tw-flex tw-flex-col tw-flex-1 tw-min-h-0",
    // Inline rather than a `tw-min-h-*` utility: it has to beat the `tw-min-h-0` above, which
    // otherwise lets the flex parent shrink the table to nothing.
    "[style.minHeight.px]": "minTableHeight",
    "[style.marginBottom.px]": "bulkBarClearance()",
  },
  imports: [
    BitCellComponent,
    BitCellDefDirective,
    BitColumnComponent,
    BitHeaderCellComponent,
    BitTableBlocksDirective,
    BitTableToolbarComponent,
    BitTableV2Component,
    ButtonModule,
    CoachmarkComponent,
    EmptyVaultComponent,
    FilterMenuModule,
    I18nPipe,
    IconModule,
    LinkModule,
    NgComponentOutlet,
    SearchModule,
    TableRowNameDirective,
    ToggleGroupModule,
    VaultIconComponent,
    VaultItemsTableActionsColumnComponent,
    VaultItemsTableCardComponent,
    VaultItemsTableFolderHeadingComponent,
  ],
})
export class VaultItemsTableComponent<C extends CipherViewLike> {
  private readonly i18nService = inject(I18nService);
  private readonly accountService = inject(AccountService);
  private readonly avatarService = inject(AvatarService);
  private readonly router = inject(Router);
  private readonly folderMoveService = inject(VaultFolderMoveService);
  private readonly view = inject(VaultItemsViewService);
  private readonly vaultBaseRoute = inject(VAULT_BASE_ROUTE);

  /**
   * The active user's avatar color, so the "My vault" tile matches their avatar.
   * Resolved here rather than as an input so no host has to plumb it through.
   */
  private readonly userAvatarColor = toSignal(
    this.accountService.activeAccount$.pipe(
      switchMap((account) =>
        account
          ? this.avatarService
              .getUserAvatarColor$(account.id)
              .pipe(map((color) => color ?? getAvatarDefaultColor(account.id, account.name)))
          : of(undefined),
      ),
    ),
  );

  /**
   * The batch bar, which the table registers its selection with in {@link registerSelection}.
   * Optional — without it the table is a plain selectable list.
   */
  private readonly batchBarService = inject<VaultBatchBarService<C>>(VaultBatchBarService, {
    optional: true,
  });

  protected readonly filterNamespace = VAULT_FILTER_NAMESPACE;
  protected readonly filterKeys = VAULT_FILTER_KEYS;
  protected readonly rowHeight = VAULT_TABLE_ROW_HEIGHT;
  protected readonly minTableHeight = VAULT_TABLE_MIN_HEIGHT;

  /** Bottom margin held while the bulk-actions bar is up. */
  protected readonly bulkBarClearance = computed(() =>
    (this.batchBarService?.selectedCount() ?? 0) > 0 ? BULK_BAR_CLEARANCE : 0,
  );

  /** The rows to display. */
  readonly ciphers = input.required<C[]>();

  /** Shows skeleton rows in place of data. */
  readonly loading = input(false, { transform: booleanAttribute });

  /** The client's overflow menu actions. */
  readonly rowActions = input<VaultItemsTableRowAction<C>[]>([]);

  /** How the built-in Copy quick action presents itself. */
  readonly copyPresentation = input<VaultItemsTableCopyPresentation>(DEFAULT_COPY_PRESENTATION);

  /** Folders used to resolve the My folders column and chip. */
  readonly folders = input<FolderView[]>([]);

  /** Collections used to resolve the Shared folders column and chip. */
  readonly collections = input<CollectionView[]>([]);

  /**
   * Organizations used to resolve the Vault column and chip.
   */
  readonly organizations = input<Organization[]>([]);

  /** Cipher types the Type chip offers. Narrow it to respect a client's feature flags. */
  readonly cipherTypes = input<CipherType[]>(ALL_CIPHER_TYPES);

  /**
   * The organization this table is scoped to, when the host has narrowed the view to one org.
   *
   * Scopes `SearchService`'s lunr index (see {@link cipherSearchMatches}) and suppresses the
   * "My vault" option in the Vault chip's empty-state fallback so a user who has no personal
   * items yet does not see a personal-vault filter while browsing an org-scoped view.
   * Leave it unset for an unscoped individual vault.
   */
  readonly scopedOrganizationId = input<OrganizationId>();

  /**
   * Filter chip selections to open the table with, keyed by chip `key` — e.g. deep-linking into
   * one shared folder. Applied once per chip as it registers, so later changes are ignored; to
   * drive chips reactively, use `bit-table-v2`'s `filterControls()` and their `setValue()`.
   */
  readonly initialFilterValues = input<Partial<VaultItemsTableFilters>>();

  /**
   * Runs when a row's name is activated. Omit to render the name as plain text rather than a button.
   */
  readonly itemAction = input<(item: C) => void | Promise<void>>();

  /** Starts a new login in one of the user's folders. Omit where the page can't create items. */
  readonly addToFolder = input<(folderId: string) => void | Promise<void>>();

  /**
   * Whether the `OrganizationDataOwnership` organization policy applies to the current user.
   * Used within the logic of determining whether the "My vault" filter should be available to the user.
   */
  readonly orgRequiresDataOwnership = input<boolean>(false);

  /**
   * The vault scope — relayed to the empty state untouched; see {@link EmptyVaultComponent}. Also
   * handed, with {@link organizations}, to the host-provided column's `visible$` as
   * {@link VaultItemColumnScope}. The table has no notion of vault scope itself.
   */
  readonly scope = input<VaultScope>();

  /** The organization the current vault scope names — relayed to the empty state untouched. */
  readonly organizationName = input<string>();

  /** The organization's "My items" collection id — also what the My items chip filters against. */
  readonly defaultCollectionId = input<string>();

  /** Whether the account has more than one vault — relayed to the empty state untouched. */
  readonly hasMultipleVaults = input(false);

  /** The shared folder the current vault scope has drilled into — relayed to the empty state untouched. */
  readonly sharedFolderName = input<string>();

  /** The account's active My vault items, which an org page's rows leave out. */
  readonly myVaultItemCount = input(0);

  /** The user's own folder the current vault scope names. */
  readonly folderName = input<string>();

  /** Whether an item is open in a panel beside the table. The folder columns give way to it. */
  readonly itemPanelOpen = input(false);

  /** The item in that panel, whose row is marked. */
  readonly openItemId = input<string>();

  /** Emits the selected rows whenever the selection changes. */
  readonly selectedChange = output<readonly C[]>();

  /**
   * Makes a whole data cell a click target for {@link itemAction}. Pointer-only — the keyboard and
   * assistive-tech path stays the name button, and nothing here enters the accessibility tree.
   */
  protected onCellActivate(row: C, event: MouseEvent) {
    const action = this.itemAction();
    if (action == null || !isRowActivationClick(event)) {
      return;
    }

    void action(row);
  }

  protected isOpen(row: C): boolean {
    return this.openItemId() != null && String(row.id) === this.openItemId();
  }

  /**
   * {@link ciphers} ordered by name serving as the table's implicit secondary sort.
   */
  private readonly sortedCiphers = computed(() =>
    [...this.ciphers()].sort((a, b) => a.name.localeCompare(b.name)),
  );

  /** Reads {@link sortedCiphers} as its data signal, so that has to be declared before this. */
  protected readonly table = defineTable<C, VaultItemsTableColumn>(this.sortedCiphers);

  /**
   * Must stay a stable reference — `bit-table-v2` rebuilds its selection model whenever this
   * changes, so an inline object literal in the template would reset the selection constantly.
   */
  protected readonly selection: SelectionConfig<C> = {
    multiple: true,
    max: MAX_SELECTION_COUNT,
    // No bulk action can operate on an item that failed to decrypt or on a restricted item.
    // `TableSelectionModel` enforces this on `select`, so select-all skips them too.
    canSelect: (row) =>
      !CipherViewLikeUtils.decryptionFailure(row) &&
      RestrictedCipherPolicy.allows(row, RestrictedCipherAction.BulkSelect),
  };

  /**
   * Keys rows by cipher id rather than object identity. `cipherListViews$` rebuilds every row
   * on each emission (see {@link reconcileSelection}), so without this `bit-table-v2` would treat
   * every unrelated row as new on any sync or edit and tear down and recreate its cells —
   * including `app-vault-icon`, which is what actually caused the icon flicker.
   */
  protected readonly trackByCipherId: TrackByFunction<C> = (_, row) => String(row.id);

  /** Host contribution of one extra column. Unprovided, the table has only its built-in columns. */
  protected readonly itemColumn: VaultItemColumn | null = inject(VAULT_ITEM_COLUMN, {
    optional: true,
  });

  /** The host-provided column's ID, checked against the built-in IDs. */
  protected readonly itemColumnKey = itemColumnKey(this.itemColumn);

  /** The configured column set to display. A host-provided column sits before `actions`. */
  protected readonly displayedColumns = signal<VaultItemsTableColumn[]>(
    this.itemColumnKey == null
      ? [...VAULT_COLUMNS]
      : [...VAULT_COLUMNS.slice(0, -1), this.itemColumnKey, "actions"],
  );

  /** What the host-provided column's `visible$` decides from. */
  private readonly itemColumnScope = computed<VaultItemColumnScope>(() => ({
    vault: this.scope(),
    organizations: this.organizations(),
  }));

  /** Whether the host-provided column shows. A failed read hides it until the scope changes. */
  private readonly itemColumnVisible = toSignal(
    toObservable(this.itemColumnScope).pipe(
      switchMap((scope) =>
        (this.itemColumn?.visible$(scope) ?? of(false)).pipe(catchError(() => of(false))),
      ),
    ),
    { initialValue: false },
  );

  protected readonly wideWindow = isAtOrLargerThanBreakpointSignal("md");
  private readonly extraWideWindow = isAtOrLargerThanBreakpointSignal("xl");

  protected readonly VaultItemsLayout = VaultItemsLayout;

  /** Whether the items show as cards rather than rows. */
  protected readonly cards = computed(() => this.view.choices().layout === VaultItemsLayout.Cards);

  /** Whether the user can group by folder: on the pages whose items span their folders. */
  protected readonly groupable = computed(() => {
    const type = this.scope()?.type;
    return (
      (type === VaultScopeType.AllItems || type === VaultScopeType.MyVault) && !this.noFolders()
    );
  });

  protected readonly grouped = computed(
    () => this.groupable() && (this.view.choices().grouped ?? true),
  );

  /**
   * The relevant columns to be displayed based on the current ciphers provided.
   *  - Vault is omitted if all ciphers belong to the same Vault
   *  - Shared Folders is omitted if all ciphers are individually owned
   *  - Username sits beside the name instead of in its own column where space is short
   *  - Website takes the place of My folders while the rows are grouped by folder
   *  - My folders is omitted on a folder's own page, where it would only repeat the folder
   *  - Both folder columns are omitted while an item is open beside the table
   *  - The host-provided column is omitted while its `visible$` is false
   *  - A phone keeps the name and the row's buttons. The opened item shows the rest.
   *  - Cards keep only the name, whose header still sorts and selects all
   */
  protected readonly visibleColumns = computed<VaultItemsTableColumn[]>(() => {
    if (this.cards()) {
      return ["name"];
    }
    if (!this.wideWindow()) {
      return this.displayedColumns().filter((column) => column === "name" || column === "actions");
    }
    const hidden = new Set<VaultItemsTableColumn>();
    if (!this.showVaultColumn()) {
      hidden.add("vault");
    }
    if (this.itemPanelOpen() || !this.showSharedFolders()) {
      hidden.add("sharedFolders");
    }
    if (this.itemPanelOpen() || !this.showMyFolders() || this.grouped()) {
      hidden.add("myFolders");
    }
    if (this.itemPanelOpen() || !this.grouped()) {
      hidden.add("website");
    }
    if (this.itemPanelOpen() || !this.extraWideWindow()) {
      hidden.add("username");
    }
    if (this.itemColumnKey != null && !this.itemColumnVisible()) {
      hidden.add(this.itemColumnKey);
    }
    return this.displayedColumns().filter((column) => !hidden.has(column));
  });

  protected readonly CipherViewLikeUtils = CipherViewLikeUtils;
  protected readonly CipherType = CipherType;
  protected readonly MY_VAULT = MY_VAULT;

  protected readonly cipherTypeLabel = (type: CipherType) => CIPHER_TYPE_LABELS.get(type) ?? "";

  /**
   * The Type chip's options: {@link cipherTypes} narrowed to the types actually present among
   * {@link ciphers}, preserving `cipherTypes()`'s ordering.
   */
  protected readonly availableCipherTypes = computed(() => {
    const present = new Set(this.ciphers().map((cipher) => CipherViewLikeUtils.getType(cipher)));
    return this.cipherTypes().filter((type) => present.has(type));
  });

  /**
   * Whether the Favorites chip has nothing to offer. Derived from the unfiltered `ciphers()`
   * input for the same reason as {@link availableCipherTypes} — see that comment.
   */
  protected readonly noFavorites = computed(
    () => !this.ciphers().some((cipher) => cipher.favorite),
  );

  /**
   * Tooltip for the disabled Favorites chip; empty while the chip is enabled, since `bitTooltip`
   * renders nothing for an empty string.
   */
  protected readonly favoritesDisabledTooltip = computed(() =>
    this.noFavorites() ? this.i18nService.t("favoritesFilterTooltip") : "",
  );

  protected readonly showMyFolders = computed(() => this.scope()?.type !== VaultScopeType.Folder);

  /** Whether the My folders chip has nothing to offer — see {@link noFavorites}. */
  protected readonly noFolders = computed(() => this.folders().length === 0);

  /** Tooltip for the disabled My folders chip — see {@link favoritesDisabledTooltip}. */
  protected readonly foldersDisabledTooltip = computed(() =>
    this.noFolders() ? this.i18nService.t("foldersFilterTooltip") : "",
  );

  protected readonly showMyItems = computed(() => {
    const scope = this.scope();
    return (
      scope?.type === VaultScopeType.Organization &&
      scope.collectionId == null &&
      this.defaultCollectionId() != null
    );
  });

  protected readonly noMyItems = computed(
    () =>
      !this.ciphers().some((cipher) => matchesMyItems(cipher, true, this.defaultCollectionId())),
  );

  protected readonly myItemsDisabledTooltip = computed(() =>
    this.noMyItems() ? this.i18nService.t("myItemsFilterTooltip") : "",
  );

  /**
   * Whether the Shared folders chip has nothing to offer: either no cipher belongs to an org,
   * or no collections have been provided to populate the dropdown.
   */
  protected readonly noSharedFolderOptions = computed(() => {
    const allPersonalCiphers = this.ciphers().every((cipher) => cipher.organizationId == null);
    return allPersonalCiphers || !this.collections().length;
  });

  /** Tooltip for the disabled Shared folders chip — see {@link favoritesDisabledTooltip}. */
  protected readonly sharedFolderDisabledTooltip = computed(() =>
    this.noSharedFolderOptions() ? this.i18nService.t("sharedFolderFilterTooltip") : "",
  );

  private readonly folderNames = computed(() => this.nameMap(this.folders()));

  /** Each shared folder's display name — see {@link sharedFolderLabel}. */
  private readonly collectionNames = computed(() =>
    this.nameMap(
      this.collections().map((collection) => ({
        id: collection.id,
        name: this.sharedFolderLabel(collection),
      })),
    ),
  );

  private readonly organizationNames = computed(() => this.nameMap(this.organizations()));

  /** The "My vault" filter option's tile. */
  protected readonly myVaultFilterTile = computed(() =>
    personalIconTile(this.userAvatarColor() ?? "brand"),
  );

  /** Tile per organization id, for the Vault filter options. */
  protected readonly organizationTiles = computed(() => {
    const tiles = new Map<string, IconTileOptions>();
    for (const organization of this.organizations()) {
      const id = idString(organization.id);
      if (id) {
        tiles.set(id, orgIconTile(organization.productTierType));
      }
    }
    return tiles;
  });

  /** Indexes named entities by id, widened to plain strings, skipping any that lack one. */
  private nameMap(items: readonly { id?: unknown; name: string }[]): Map<string, string> {
    const map = new Map<string, string>();
    for (const item of items) {
      const id = idString(item.id);
      if (id) {
        map.set(id, item.name);
      }
    }
    return map;
  }

  /**
   * Whether there are any ciphers that belong to the personal vault.
   */
  private readonly hasPersonalCiphers = computed(() =>
    this.ciphers().some((cipher) => !idString(cipher.organizationId)),
  );

  /** Whether the rows can include My vault items. */
  private readonly myVaultInRows = computed(() => {
    const canHaveEmptyPersonalVault =
      !this.ciphers().filter((cipher) => !cipher.organizationId).length &&
      !this.scopedOrganizationId() &&
      !this.orgRequiresDataOwnership();
    return this.hasPersonalCiphers() || canHaveEmptyPersonalVault;
  });

  /**
   * Under data ownership the nav drops My vault, so on an org page the Vault chip is the only way
   * back to its items.
   */
  private readonly myVaultOutsideScope = computed(
    () =>
      this.scope()?.type === VaultScopeType.Organization &&
      this.orgRequiresDataOwnership() &&
      this.myVaultItemCount() > 0,
  );

  /**
   * Whether the Vault chip offers "My vault".
   */
  protected readonly showMyVaultOption = computed(
    () => this.myVaultInRows() || this.myVaultOutsideScope(),
  );

  /** Overrides the chip's row count, which can't see My vault items outside the rows. */
  protected readonly myVaultOptionCount = computed(() =>
    this.myVaultOutsideScope() ? this.myVaultItemCount() : undefined,
  );

  /**
   * Whether the user's items can span more than one vault:
   * - multiple organizations are present, or
   * - exactly one organization is present alongside a personal vault.
   */
  private spansMultipleVaults(organizations: Organization[], includesMyVault: boolean): boolean {
    return organizations.length > 1 || (includesMyVault && organizations.length === 1);
  }

  /**
   * Whether the Vault chip should be shown. Driven by {@link sortedOrganizations}, so the chip
   * only appears when the user can filter between the vaults it actually offers.
   */
  protected readonly showVaults = computed(() =>
    this.spansMultipleVaults(this.sortedOrganizations(), this.showMyVaultOption()),
  );

  /**
   * Whether the Vault column should be shown. Driven by the unfiltered `organizations` input
   * rather than {@link sortedOrganizations}: a disabled organization still owns rows in the table,
   * so the column has to label them even though the chip doesn't offer the organization.
   * Ignores {@link myVaultOutsideScope}, whose items never appear as rows here.
   */
  protected readonly showVaultColumn = computed(() =>
    this.spansMultipleVaults(this.organizations(), this.myVaultInRows()),
  );

  /**
   * The organizations the Vault chip offers. Derived from the `organizations` input
   * so the options don't change as ciphers are filtered in or out. Disabled organizations are
   * left out: the user can't act on their items, so the option would be a dead end.
   */
  protected readonly sortedOrganizations = computed(() =>
    this.organizations()
      .filter((organization) => organization.enabled)
      .sort((a, b) => a.name.localeCompare(b.name)),
  );

  /**
   * Whether the Shared folders chip and column should be shown.
   *
   * Driven by the organizations input rather than the cipher rows, so the chip stays
   * visible even when org-owned ciphers are filtered out.
   */
  protected readonly showSharedFolders = computed(() => this.organizations().length > 0);

  /** The Shared folders chip's nested options, when it isn't grouped by organization. */
  protected readonly nestedSharedFolders = computed(() =>
    this.buildNestedSharedFolders(this.collections()),
  );

  /**
   * Whether the Shared folders chip has enough collections to group by organization instead of
   * listing them flat. Matches `bit-filter-menu`'s own `SEARCH_THRESHOLD` (also 10, exclusive) so
   * the in-menu search and the grouping kick in at the same point.
   */
  protected readonly groupSharedFolders = computed(() => this.collections().length > 10);

  /**
   * The Shared folders chip's options grouped by owning organization, for when there are enough
   * collections to warrant it (see {@link groupSharedFolders}). Groups are sorted by organization
   * name, and each group's collections are sorted by name — both for the same menu stability
   * {@link sortedOrganizations} exists for. A collection whose organization isn't in
   * {@link organizations} falls back to the localized "organization" label, matching
   * {@link vaultName}.
   */
  protected readonly groupedSharedFolders = computed(() => {
    const names = this.organizationNames();
    const groups = new Map<
      string,
      { organizationId: string; name: string; collections: CollectionView[] }
    >();
    for (const collection of this.collections()) {
      const organizationId = idString(collection.organizationId) ?? "";
      let group = groups.get(organizationId);
      if (!group) {
        group = {
          organizationId,
          name: names.get(organizationId) ?? this.i18nService.t("organization"),
          collections: [],
        };
        groups.set(organizationId, group);
      }
      group.collections.push(collection);
    }
    return [...groups.values()]
      .map((group) => ({
        ...group,
        collections: this.buildNestedSharedFolders(group.collections),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  /**
   * The My folders chip's nested options, {@link NO_FOLDER} pinned first. A chip can only take
   * `options` as an array input or as projected content, never both, so the pinned row has to be
   * part of the tree rather than projected `bit-filter-option` markup alongside it.
   */
  protected readonly nestedFolders = computed<FilterOptionNode<string>[]>(() => [
    { value: NO_FOLDER, label: this.i18nService.t("noneFolder"), options: [] },
    ...this.buildNestedFolders(this.folders()),
  ]);

  /** The owning vault's display name: the organization's name, or "My vault". */
  protected vaultName(cipher: C): string {
    const organizationId = idString(cipher.organizationId);
    if (!organizationId) {
      return this.i18nService.t("myVault");
    }
    return this.organizationNames().get(organizationId) ?? this.i18nService.t("organization");
  }

  /**
   * The names of the collections this cipher belongs to, in order. Collections missing from
   * {@link collections} are dropped.
   */
  private resolveSharedFolderText(cipher: C): string {
    const names = this.collectionNames();
    return (cipher.collectionIds ?? [])
      .map((collectionId) => names.get(String(collectionId)))
      .filter((name) => name != null)
      .sort((a, b) => a.localeCompare(b))
      .join(", ");
  }

  /** Each row's shared folder names, resolved once because sorting reads them many times. */
  private readonly sharedFolderTexts = computed(
    () =>
      new Map(
        this.ciphers().map((cipher) => [String(cipher.id), this.resolveSharedFolderText(cipher)]),
      ),
  );

  protected sharedFolderText(cipher: C): string | undefined {
    return this.sharedFolderTexts().get(String(cipher.id));
  }

  protected folderText(cipher: C): string | undefined {
    const id = idString(cipher.folderId);
    return id ? this.folderNames().get(id) : undefined;
  }

  protected subtitle(cipher: C): string | undefined {
    return CipherViewLikeUtils.subtitle(cipher, this.i18nService);
  }

  protected website(cipher: C): string | undefined {
    const uri = CipherViewLikeUtils.uri(cipher);
    return uri ? Utils.getHostname(uri)?.replace(/^www\./, "") : undefined;
  }

  /**
   * Sort comparators for the synthetic columns. The table's default comparator reads
   * `row[columnName]`, which is undefined for a column with no matching field — so without
   * these, sorting those headers would silently do nothing.
   */
  protected readonly sortByVault: SortFn = (a: C, b: C) =>
    this.vaultName(a).localeCompare(this.vaultName(b));

  protected readonly sortBySharedFolders: SortFn = (a: C, b: C) =>
    this.compareNames(this.sharedFolderText(a), this.sharedFolderText(b));

  protected readonly sortByUsername: SortFn = (a: C, b: C) =>
    this.compareNames(this.subtitle(a), this.subtitle(b));

  protected readonly sortByWebsite: SortFn = (a: C, b: C) =>
    this.compareNames(this.website(a), this.website(b));

  protected readonly sortByFolders: SortFn = (a: C, b: C) =>
    this.compareNames(this.folderText(a), this.folderText(b));

  /**
   * Orders by name, sorting rows with no memberships after named ones, so they land last ascending
   * and first descending, since `bit-table-v2` negates the result for a descending sort.
   *
   * Equal names return `0` so the row order falls through to {@link sortedCiphers}
   */
  private compareNames(a: string | undefined, b: string | undefined): number {
    if (!a && !b) {
      return 0;
    }
    if (!a) {
      return 1;
    }
    if (!b) {
      return -1;
    }
    return a.localeCompare(b);
  }

  /**
   * The projected `bit-table-v2`, read for the search term it adopts from `bit-search` under
   * {@link SEARCH_FILTER_KEY}. A view query rather than the predicate's `values`, because a
   * memoized search result has to be computed outside the per-row call.
   */
  private readonly tableComponent = viewChild(BitTableV2Component<C>);

  /** Says how many of the items a search or filter left, and not only how many there are now. */
  protected readonly countLabel = ({ total }: TableRowRange): string => {
    const all = this.ciphers().length;
    if (all === 1) {
      return this.i18nService.t(total === 1 ? "itemSingular" : "itemNoneOfOne");
    }
    return total === all
      ? this.i18nService.t("itemCount", total)
      : this.i18nService.t("itemCountOfTotal", total, all);
  };

  private readonly width = observedWidth(inject<ElementRef<HTMLElement>>(ElementRef));

  private readonly folderTree = computed(() => getNestedFolderTree([...this.folders()]));

  private readonly itemDepths = computed(() => folderDepths(this.folderTree()));

  /** How far a row is set in under its folder's heading. */
  protected indent(row: C): number {
    return this.grouped() ? (this.itemDepths().get(String(row.folderId)) ?? 1) * FOLDER_INDENT : 0;
  }

  /** The folders the user left open. Until they touch one, the first folder with items in it. */
  private readonly openFolders = computed<ReadonlySet<string>>(() => {
    const chosen = this.view.choices().openFolders;
    if (chosen != null) {
      return new Set(chosen);
    }
    const used = new Set(this.ciphers().map((cipher) => idString(cipher.folderId)));
    const holdsItems = (folder: TreeNode<FolderView>): boolean =>
      used.has(folder.node.id) || folder.children.some(holdsItems);
    return new Set([this.folderTree().find(holdsItems)?.node.id ?? NO_FOLDER]);
  });

  /** Whether a search or filter is leaving items out. */
  private readonly narrowed = computed(
    () => (this.tableComponent()?.filteredCount() ?? Infinity) < this.ciphers().length,
  );

  /**
   * A search or filter opens every folder, so no match hides in a closed one. These are the ones
   * closed since, which a new search or filter opens again. The user's own choice is untouched.
   */
  private readonly closedWhileNarrowed = linkedSignal<unknown, ReadonlySet<string>>({
    source: () => this.tableComponent()?.filterValues(),
    computation: () => new Set(),
  });

  private readonly allFolderIds = computed(() => [...folderIds(this.folderTree()), NO_FOLDER]);

  private folderOpen(folderId: string): boolean {
    return this.narrowed()
      ? !this.closedWhileNarrowed().has(folderId)
      : this.openFolders().has(folderId);
  }

  protected readonly anyFolderOpen = computed(() =>
    this.allFolderIds().some((folderId) => this.folderOpen(folderId)),
  );

  private setFoldersOpen(ids: readonly string[], open: boolean): void {
    const isOpen = new Set(this.allFolderIds().filter((folderId) => this.folderOpen(folderId)));
    ids.forEach((folderId) => (open ? isOpen.add(folderId) : isOpen.delete(folderId)));
    if (this.narrowed()) {
      this.closedWhileNarrowed.set(
        new Set(this.allFolderIds().filter((folderId) => !isOpen.has(folderId))),
      );
    } else {
      this.view.update({ openFolders: [...isOpen] });
    }
  }

  protected toggleAllFolders(): void {
    this.setFoldersOpen(this.allFolderIds(), !this.anyFolderOpen());
  }

  /** Opens or closes one folder. Closed from the top of the list, its heading stays in view. */
  protected onFolderOpenChange(folder: VaultFolderBlock<C>, open: boolean, pinned: boolean): void {
    if (folder.open === open) {
      return;
    }
    if (pinned) {
      this.tableComponent()?.scrollToBlock(folder.key);
    }
    this.setFoldersOpen([folder.folderId], open);
  }

  protected onInnerOpenChange(folder: VaultFolderBlock<C>, open: boolean): void {
    this.setFoldersOpen(open ? [folder.folderId, ...folder.inner] : folder.inner, open);
  }

  protected setGrouped(grouped: boolean): void {
    this.view.update({ grouped });
  }

  protected setLayout(layout: VaultItemsLayout | undefined): void {
    this.view.update({ layout });
  }

  /** How the rows are laid out: under folders, as cards, both, or neither. */
  protected readonly arrange = computed<TableArrange<C, VaultItemsBlock<C>> | undefined>(() => {
    const cards = this.cards();
    const strips = (items: readonly C[], key: string, depth: number) =>
      cardStrips(items, { key, indent: depth * FOLDER_INDENT, width: this.width() });

    if (!this.grouped()) {
      return cards ? (rows) => strips(rows, "all", 0) : undefined;
    }
    return (rows) =>
      groupByFolder(rows, {
        folders: this.folderTree(),
        noFolderName: this.i18nService.t("noneFolder"),
        open: (folderId) => this.folderOpen(folderId),
        hideEmpty: this.narrowed(),
        layOut: cards ? strips : (items) => items.map((row) => ({ row })),
      });
  });

  /** The items being dragged. Held here, so the drag itself carries nothing about them. */
  private readonly dragged = signal<readonly C[]>([]);

  /** Whether the item can be dragged onto a folder's heading. */
  protected draggable(row: C): boolean {
    return this.grouped() && (this.tableComponent()?.selectionModel()?.isSelectable(row) ?? false);
  }

  /** Dragging a selected item takes the whole selection along. */
  protected onDragStart(row: C, event: DragEvent): void {
    // An item's icon can be dragged as a picture even where the item can't.
    if (event.dataTransfer == null || !this.draggable(row)) {
      return;
    }
    const selection = this.tableComponent()?.selectionModel();
    this.dragged.set(selection?.isSelected(row) ? selection.selected() : [row]);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData(VAULT_ITEMS_DRAG_TYPE, "");
  }

  protected async onItemsDrop(folder: VaultFolderBlock<C>): Promise<void> {
    await this.folderMoveService.moveTo(this.dragged(), {
      id: folder.folderId === NO_FOLDER ? undefined : folder.folderId,
      name: folder.name,
    });
  }

  private readonly coachmark = inject(CoachmarkService);
  private readonly popoverService = inject(PopoverService);
  private readonly toolbar = viewChild(BitTableToolbarComponent);
  private readonly filtersCoachmark = viewChild<CoachmarkComponent>("filtersCoachmark");

  /** Spotlights the filter chips, or the filter button when collapsed, during the walkthrough's filters step. */
  private readonly showFiltersCoachmark = effect((onCleanup) => {
    const popover = this.filtersCoachmark()?.popover();
    const toolbar = this.toolbar();
    if (!popover || !toolbar || !this.coachmark.isStepActive("filters")) {
      return;
    }

    const anchor = computed(() => toolbar.filterChips() ?? toolbar.filterButton());
    const ref = this.popoverService.open(popover, anchor, {
      spotlight: true,
      closeOnBackdropClick: false,
      position: this.coachmark.getStepPosition("filters"),
    });
    onCleanup(() => ref.close());
  });

  /**
   * Registers the table's `TableSelectionModel<C>` as the batch bar's selection source, so checking
   * rows drives its `can*` signals. Deferred to an effect: `selectionModel()` is a view query.
   */
  private readonly registerSelection = effect((onCleanup) => {
    const model = this.tableComponent()?.selectionModel();
    if (model == null) {
      return;
    }

    const batchBar = this.batchBarService;
    if (batchBar == null) {
      return;
    }

    const teardown = batchBar.registerSelection({
      selected: computed(() => {
        const visibleIds = new Set(model.selectable().map((c) => String(c.id)));
        return model
          .selected()
          .filter((cipher) => visibleIds.has(String(cipher.id)))
          .map((cipher): VaultItem<C> => ({ cipher }));
      }),
      clear: () => model.clear(),
    });

    // The service is provided above this table, so without this its selection would outlive the
    // component that owns it.
    onCleanup(teardown);
  });

  /**
   * Sends a "My vault" pick to All items when this page can't show it. Cleared from the chip before
   * the table mirrors it to the URL, so the page never records it in its filter memory.
   */
  private readonly redirectMyVaultPick = effect(() => {
    const control = this.tableComponent()
      ?.filterControls()
      .find((filterControl) => filterControl.key() === VAULT_FILTER_KEYS.vault);
    const value = control?.value();
    if (
      control == null ||
      !this.myVaultOutsideScope() ||
      !Array.isArray(value) ||
      !value.includes(MY_VAULT)
    ) {
      return;
    }

    untracked(() => {
      const rest = value.filter((vault) => vault !== MY_VAULT);
      control.setValue(rest.length > 0 ? rest : undefined);
      void this.router.navigate(vaultScopeCommands(ALL_ITEMS_SCOPE, this.vaultBaseRoute), {
        queryParams: { [`${VAULT_FILTER_NAMESPACE}.${VAULT_FILTER_KEYS.vault}`]: MY_VAULT },
      });
    });
  });

  /** Carries the selection onto each new set of rows — see {@link reconcileSelection}. */
  private readonly keepSelectionOnRows = effect(() => {
    const rows = this.sortedCiphers();
    const model = this.tableComponent()?.selectionModel();
    if (model == null) {
      return;
    }
    untracked(() => this.reconcileSelection(model, rows));
  });

  /**
   * Re-points the selection at the current rows, by cipher id.
   *
   * The selection holds row *objects*, and `bit-table-v2` rebuilds its model only when the selection
   * config's identity changes — never when the data does. But `cipherListViews$` rebuilds every view
   * on each emission, so any sync or edit hands us fresh objects for the same ciphers.
   *
   * Matched on id rather than cleared outright, so a background sync doesn't cost an in-progress
   * selection. A cipher that's gone from the rows drops out of it.
   */
  private reconcileSelection(model: TableSelectionModel<C>, rows: readonly C[]): void {
    const selected = model.selected();
    if (selected.length === 0) {
      return;
    }

    const ids = new Set(selected.map((cipher) => String(cipher.id)));
    const current = rows.filter((row) => ids.has(String(row.id)));

    if (current.length === selected.length && current.every((row) => selected.includes(row))) {
      return;
    }

    model.clear();
    model.select(...current);
  }

  private readonly searchTerm = computed(
    () =>
      (this.tableComponent()?.filterValues() as VaultItemsTableFilters | undefined)?.search ?? "",
  );

  /** Reads the signals above, so all of them have to be declared before this. */
  private readonly searchMatches = cipherSearchMatches(
    this.ciphers,
    this.searchTerm,
    this.scopedOrganizationId,
  );

  /** Host contribution of one filter chip. Unprovided, the table has only its built-in chips. */
  protected readonly itemFilter: VaultItemFilter | null = inject(VAULT_ITEM_FILTER, {
    optional: true,
  });

  /** The contributed chip's selection key, checked against the keys the table uses itself. */
  protected readonly contributedFilterKey = contributedFilterKey(this.itemFilter);

  /** The contributed chip's options, already localized by the host. Empty hides the chip. */
  protected readonly contributedOptions = toSignal(
    this.contributedFilterKey == null || this.itemFilter == null
      ? of<readonly VaultItemFilterOption[]>([])
      : this.itemFilter.options$,
    { initialValue: [] as readonly VaultItemFilterOption[] },
  );

  /**
   * Icon tile per contributed option, so each option's binding keeps a stable identity across
   * change detection.
   */
  protected readonly contributedTiles = computed(() => {
    const tiles = new Map<string, IconTileOptions>();
    for (const option of this.contributedOptions()) {
      tiles.set(option.id, { icon: option.icon, variant: option.tileVariant });
    }
    return tiles;
  });

  /**
   * Turns true the first time the predicate sees a selection for the contributed chip, from the
   * user or restored from the URL, so a vault that never uses the chip makes no `matches$` call.
   * Delivered on a microtask, since writing a signal inside `bit-table-v2`'s computeds throws.
   */
  private readonly contributedRequests = new Subject<void>();
  private readonly contributedRequested = toSignal(
    this.contributedRequests.pipe(
      take(1),
      observeOn(asapScheduler),
      map(() => true),
    ),
    { initialValue: false },
  );

  /**
   * Row IDs each option admits, from one live `matches$` call per row list. A change keeps the old
   * map until the new one lands, so the table stays filtered meanwhile. A failed read lets every
   * row pass: an error reaching the signal would rethrow inside `bit-table-v2`'s filter.
   */
  private readonly contributedMatches: Signal<
    ReadonlyMap<string, ReadonlySet<CipherId>> | undefined
  > = toSignal(
    toObservable(
      computed(() => ({
        requested: this.contributedRequested(),
        options: this.contributedOptions(),
        ciphers: this.ciphers(),
      })),
    ).pipe(
      switchMap(({ requested, options, ciphers }) => {
        const provider = this.itemFilter;
        if (!requested || provider == null || options.length === 0) {
          return of<ReadonlyMap<string, ReadonlySet<CipherId>> | undefined>(undefined);
        }
        // Called on the provider, not detached: an implementation may read `this`.
        return provider
          .matches$(ciphers)
          .pipe(
            catchError(() => of<ReadonlyMap<string, ReadonlySet<CipherId>> | undefined>(undefined)),
          );
      }),
    ),
    { initialValue: undefined },
  );

  /**
   * The single client-side predicate `bit-table-v2` derives everything from: the visible rows,
   * the toolbar's item count, the select-all scope, each chip option's faceted count, and the
   * empty-versus-no-matches branch.
   *
   * The search term is the one filter it doesn't read off `values`: `SearchService` is
   * asynchronous and set-based, so the term is resolved to a set of matching ids out of band by
   * {@link cipherSearchMatches} and consulted here. A new predicate when a search resolves is
   * what makes the table re-filter.
   *
   * The signals are read once here, not inside the predicate: the table calls the predicate for
   * every row on each filter change, and a signal read costs more than the test it feeds.
   */
  protected readonly filter = computed(() => {
    const searchMatches = this.searchMatches();
    const myItemsCollectionId = this.defaultCollectionId();
    return (cipher: C, values: VaultItemsTableFilters): boolean =>
      this.matchesSearch(cipher, searchMatches) &&
      matchesType(cipher, values.type) &&
      matchesFavorite(cipher, values.favorites) &&
      matchesVault(cipher, values.vault) &&
      matchesMyItems(cipher, values.myItems, myItemsCollectionId) &&
      matchesSharedFolder(cipher, values.sharedFolder) &&
      matchesFolder(cipher, values.folder) &&
      this.matchesContributed(cipher, values);
  });

  /**
   * The chips whose options `bit-table-v2` counts in one pass. Each entry must agree with the
   * chip's matcher in {@link filter}.
   */
  protected readonly optionValues = {
    [VAULT_FILTER_KEYS.sharedFolder]: sharedFolderValues,
    [VAULT_FILTER_KEYS.folder]: folderValues,
  };

  /**
   * Whether the cipher is among the active search's matches. `undefined` matches means no
   * searchable term is active, so every row passes — see {@link cipherSearchMatches}.
   */
  private matchesSearch(cipher: C, matches: ReadonlySet<string> | undefined): boolean {
    return matches === undefined || matches.has(String(cipher.id));
  }

  /**
   * Whether the cipher is among any selected contributed option's matches: OR within the chip, AND
   * with the other chips. Unresolved matches let every row pass, as in {@link matchesSearch}, and so
   * does an option ID the host does not offer (an old link). Also accepts a lone ID, which a URL
   * with one value carries.
   */
  private matchesContributed(cipher: C, values: VaultItemsTableFilters): boolean {
    if (this.contributedFilterKey == null) {
      return true;
    }
    const value = (values as Record<string, unknown>)[this.contributedFilterKey];
    const selected =
      value == null ? [] : Array.isArray(value) ? value.map(String) : [String(value)];
    if (selected.length === 0) {
      return true;
    }
    this.contributedRequests.next();
    const byOption = this.contributedMatches();
    if (byOption === undefined) {
      return true;
    }
    const id = String(cipher.id) as CipherId;
    return selected.some((optionId) => {
      const matches = byOption.get(optionId);
      return matches === undefined || matches.has(id);
    });
  }

  /**
   * Turns true the first time the host-provided column is sorted, so a vault that never sorts it
   * makes no `sortRanks$` calls. Delivered on a microtask, as {@link contributedRequested}.
   */
  private readonly contributedSortRequests = new Subject<void>();
  private readonly contributedSortRequested = toSignal(
    this.contributedSortRequests.pipe(
      take(1),
      observeOn(asapScheduler),
      map(() => true),
    ),
    { initialValue: false },
  );

  /**
   * Each row's sort rank in the host-provided column, by cipher id. A change keeps the old map
   * until the new one lands, so the order holds steady meanwhile. A failed read falls back to name
   * order: an error reaching the signal would rethrow inside `bit-table-v2`'s sort and blank the
   * table.
   */
  private readonly contributedRanks: Signal<ReadonlyMap<CipherId, number> | undefined> = toSignal(
    toObservable(
      computed(() => ({
        requested: this.contributedSortRequested(),
        ciphers: this.ciphers(),
      })),
    ).pipe(
      switchMap(({ requested, ciphers }) => {
        const provider = this.itemColumn;
        if (!requested || provider?.sortRanks$ == null) {
          return of<ReadonlyMap<CipherId, number> | undefined>(undefined);
        }
        // Called on the provider, not detached: an implementation may read `this`.
        return provider
          .sortRanks$(ciphers)
          .pipe(catchError(() => of<ReadonlyMap<CipherId, number> | undefined>(undefined)));
      }),
    ),
    { initialValue: undefined },
  );

  /**
   * Orders the host-provided column by its {@link contributedRanks}, unranked rows last ascending.
   * Until the ranks resolve every row ties, leaving them in name order.
   */
  protected readonly sortByContributed: SortFn = (a: C, b: C) => {
    this.contributedSortRequests.next();
    const ranks = this.contributedRanks();
    if (ranks === undefined) {
      return 0;
    }
    return this.compareRanks(ranks.get(a.id as CipherId), ranks.get(b.id as CipherId));
  };

  /** Like {@link compareNames}: a missing rank sorts after a present one, and ties return `0`. */
  private compareRanks(a: number | undefined, b: number | undefined): number {
    if (a === undefined && b === undefined) {
      return 0;
    }
    if (a === undefined) {
      return 1;
    }
    if (b === undefined) {
      return -1;
    }
    return a - b;
  }

  /**
   * Clears every chip filter, leaving the search term untouched.
   */
  protected clearChipFilters(
    table: BitTableV2Component<C, VaultItemsTableColumn, VaultItemsTableFilters>,
  ): void {
    for (const control of table.filterControls()) {
      if (control.key() !== SEARCH_FILTER_KEY) {
        control.setValue(undefined);
      }
    }
  }

  /** Clears the search term, leaving chip filters untouched — see {@link clearChipFilters}. */
  protected clearSearch(
    table: BitTableV2Component<C, VaultItemsTableColumn, VaultItemsTableFilters>,
  ): void {
    table
      .filterControls()
      .find((control) => control.key() === SEARCH_FILTER_KEY)
      ?.setValue("");
  }

  /**
   * A shared folder's display name (see {@link sharedFolderDisplayName}) without its parent path
   * (see {@link sharedFolderName}).
   */
  private sharedFolderLabel(collection: CollectionView): string {
    return sharedFolderName({ name: sharedFolderDisplayName(collection, this.i18nService) });
  }

  /**
   * Builds the shared folder tree via {@link getNestedCollectionTree}, the same name-delimited
   * nesting used for the collections sidebar — so a collection whose parent path is missing
   * (or belongs to a different organization) nests and sorts identically here and there, rather
   * than diverging with bespoke logic. That helper buckets its return by organization, so the
   * top level is re-sorted by label here to restore one global alphabetical list — safe to call
   * with collections spanning more than one org (see {@link nestedSharedFolders}), where the
   * per-org clusters would otherwise stay grouped with no section header to explain why.
   *
   * Shaped as {@link FilterOptionNode} so it binds directly to `bit-filter-menu`'s `options`
   * input — the collection tree is data-driven and can nest arbitrarily deep, which is exactly
   * what that input is for.
   */
  private buildNestedSharedFolders(
    sharedFolders: CollectionView[],
  ): FilterOptionNode<CollectionId>[] {
    const toNode = (node: TreeNode<CollectionView>): FilterOptionNode<CollectionId> => ({
      value: node.node.id,
      label: this.sharedFolderLabel(node.node),
      options: node.children.map(toNode),
    });
    return getNestedCollectionTree([...sharedFolders])
      .map(toNode)
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  /**
   * Builds the My folders tree via {@link getNestedFolderTree}, the same name-delimited nesting
   * {@link buildNestedSharedFolders} uses for collections — so a folder whose parent path is
   * missing nests and sorts the same way a collection in that situation would.
   */
  private buildNestedFolders(folders: FolderView[]): FilterOptionNode<string>[] {
    const toNode = (node: TreeNode<FolderView>): FilterOptionNode<string> => ({
      value: node.node.id,
      label: node.node.name,
      options: node.children.map(toNode),
    });
    return getNestedFolderTree([...folders]).map(toNode);
  }
}
