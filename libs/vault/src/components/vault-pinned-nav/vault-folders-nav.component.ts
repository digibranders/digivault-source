import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { isActive, QueryParamsHandling, Router } from "@angular/router";
import { map, switchMap } from "rxjs";

// eslint-disable-next-line no-restricted-imports
import { CollectionService } from "@bitwarden/admin-console/common";
import { OrganizationService } from "@bitwarden/common/admin-console/abstractions/organization/organization.service.abstraction";
import { AccountService } from "@bitwarden/common/auth/abstractions/account.service";
import { getUserId } from "@bitwarden/common/auth/services/account.service";
import { OrganizationId } from "@bitwarden/common/types/guid";
import { CipherService } from "@bitwarden/common/vault/abstractions/cipher.service";
import { FolderService } from "@bitwarden/common/vault/abstractions/folder/folder.service.abstraction";
import { CipherViewLike } from "@bitwarden/common/vault/utils/cipher-view-like-utils";
import { NavigationModule } from "@bitwarden/components";
import { I18nPipe } from "@bitwarden/ui-common";

import { foldersListCommands, sharedFoldersCommands } from "../../models/vault-scope";
import { EXACT_PATH } from "../../routing/exact-path";

import { flattenNavNodes, myFolderNavNodes, sharedFolderNavNodes } from "./folder-nav-nodes";
import { VaultFolderNavNodeComponent } from "./vault-folder-nav-node.component";

/** The most top-level folders the list starts open with. A longer one starts closed. */
const MAX_OPEN_FOLDERS = 15;

/**
 * A folders entry of the side nav with every folder nested beneath it: one organization's Shared
 * folders, or, without an {@link organizationId}, the user's My folders. A plain item while there
 * are no folders to nest.
 */
@Component({
  selector: "vault-folders-nav",
  templateUrl: "./vault-folders-nav.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NavigationModule, I18nPipe, VaultFolderNavNodeComponent],
})
export class VaultFoldersNavComponent {
  readonly organizationId = input<OrganizationId>();

  /** Leaves the entry unlit while a pinned folder, which has an entry of its own, is in view. */
  readonly hideActiveStyles = input(false);

  private readonly collectionService = inject(CollectionService);
  private readonly cipherService = inject(CipherService);
  private readonly folderService = inject(FolderService);
  private readonly organizationService = inject(OrganizationService);
  private readonly router = inject(Router);

  private readonly userId$ = inject(AccountService).activeAccount$.pipe(getUserId);

  private readonly collections = toSignal(
    this.userId$.pipe(switchMap((userId) => this.collectionService.decryptedCollections$(userId))),
    { initialValue: [] },
  );

  private readonly folders = toSignal(
    this.userId$.pipe(switchMap((userId) => this.folderService.folderViews$(userId))),
    { initialValue: [] },
  );

  /** For the counts, which stay absent until the vault is decrypted. */
  private readonly ciphers = toSignal(
    this.userId$.pipe(
      switchMap((userId) => this.cipherService.cipherListViews$(userId)),
      // Emits null until the first decrypt completes.
      map((ciphers): CipherViewLike[] => ciphers ?? []),
    ),
    { initialValue: [] },
  );

  private readonly organizations = toSignal(
    this.userId$.pipe(switchMap((userId) => this.organizationService.organizations$(userId))),
    { initialValue: [] },
  );

  protected readonly exactPath = EXACT_PATH;
  protected readonly maxOpen = MAX_OPEN_FOLDERS;

  protected readonly shared = computed(() => this.organizationId() != null);
  protected readonly icon = computed(() => (this.shared() ? "bwi-shared-folder" : "bwi-folder"));
  protected readonly label = computed(() => (this.shared() ? "sharedFolders" : "myFolders"));

  protected readonly organization = computed(() =>
    this.organizations().find((organization) => organization.id === this.organizationId()),
  );

  protected readonly nodes = computed(() => {
    const organizationId = this.organizationId();
    return organizationId == null
      ? myFolderNavNodes(this.folders(), this.ciphers())
      : sharedFolderNavNodes(organizationId, this.collections(), this.ciphers());
  });

  /** The page listing the folders. Computed so `routerLink` gets the same array on every pass. */
  protected readonly listRoute = computed(() => {
    const organizationId = this.organizationId();
    return organizationId == null ? foldersListCommands() : sharedFoldersCommands(organizationId);
  });

  private readonly listActive = computed(() =>
    isActive(this.router.createUrlTree(this.listRoute()), this.router, EXACT_PATH),
  );

  protected readonly listInView = computed(() => this.listActive()());

  /** `"preserve"` while the list is in view, which makes a click on its own entry a no-op. */
  protected readonly listQueryParamsHandling = computed<QueryParamsHandling | undefined>(() =>
    this.listInView() ? "preserve" : undefined,
  );

  private readonly folderInView = computed(
    () =>
      flattenNavNodes(this.nodes()).find(({ route }) =>
        isActive(this.router.createUrlTree(route), this.router, EXACT_PATH)(),
      )?.id,
  );

  private readonly previousFolderInView = signal<string | undefined>(undefined);

  constructor() {
    // Leaves a folder's page for the list once the folder is deleted, from here or elsewhere.
    effect(() => {
      const previous = untracked(this.previousFolderInView);
      const current = this.folderInView();
      this.previousFolderInView.set(current);
      if (
        previous != null &&
        current == null &&
        !flattenNavNodes(this.nodes()).some((node) => node.id === previous)
      ) {
        void this.router.navigate(this.listRoute(), { replaceUrl: true });
      }
    });
  }
}
