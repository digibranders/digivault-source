import { CollectionView } from "@bitwarden/common/admin-console/models/collections";
import { getNestedCollectionTree } from "@bitwarden/common/admin-console/utils/collection-utils";
import { CollectionId, OrganizationId } from "@bitwarden/common/types/guid";
import { TreeNode } from "@bitwarden/common/vault/models/domain/tree-node";
import { FolderView } from "@bitwarden/common/vault/models/view/folder.view";
import { CipherViewLike } from "@bitwarden/common/vault/utils/cipher-view-like-utils";
import { getNestedFolderTree } from "@bitwarden/common/vault/utils/folder-utils";

import { myFolderItemCounts } from "../../models/folder-table-row";
import { folderCommands, vaultScopeCommands, VaultScopeType } from "../../models/vault-scope";
import { sharedFolderName } from "../../utils/shared-folder-name";
import { sharedFolderItemCounts } from "../shared-folders/shared-folder-rows";

/** A folder as the side nav renders it, with the folders nested beneath it. */
export type FolderNavNode = {
  id: string;

  /** The folder's own name, without the path of the folders it is nested in. */
  name: string;

  /**
   * The folder's route commands. Held here rather than built per render so `routerLink` gets the
   * same array on every change detection pass.
   */
  route: string[];

  /** Set for a shared folder, whose options menu acts on it. */
  collection?: CollectionView;

  /** Items directly in the folder, as its page lists them. Unset where no count is shown. */
  itemCount?: number;

  children: FolderNavNode[];
};

/** The organization's shared folders as a tree. Its "My items" collection is left out. */
export function sharedFolderNavNodes(
  organizationId: OrganizationId,
  collections: CollectionView[],
  ciphers: CipherViewLike[],
): FolderNavNode[] {
  const counts = sharedFolderItemCounts(ciphers, organizationId);
  return sharedFolderTree(organizationId, collections).map((node) =>
    toSharedFolderNode(node, counts),
  );
}

/** The user's own folders as a tree. A folder with no name has no place in it and is left out. */
export function myFolderNavNodes(
  folders: FolderView[],
  ciphers: CipherViewLike[],
): FolderNavNode[] {
  const counts = myFolderItemCounts(ciphers);
  const toNode = ({ node, children }: TreeNode<FolderView>): FolderNavNode => ({
    id: node.id,
    name: sharedFolderName(node),
    route: folderCommands(node.id),
    itemCount: counts.get(node.id) ?? 0,
    children: children.map(toNode),
  });
  return getNestedFolderTree(folders.filter((folder) => !!folder.id && !!folder.name)).map(toNode);
}

export type ResolvePinnedFolderNodesParams = {
  organizationId: OrganizationId;

  /** Every collection the user holds; those of other organizations are ignored. */
  collections: CollectionView[];

  /** The pinned ids, which may name folders that no longer resolve or belong to other vaults. */
  pinnedIds: readonly CollectionId[];
};

/**
 * The organization's pinned shared folders, each with every folder nested beneath it.
 *
 * Pinned ids that name nothing the user can see in this organization are dropped from the result,
 * never from storage. A folder pinned alongside one of its ancestors appears twice: as its own
 * entry, and inside the ancestor's children. The organization's "My items" collection is left out.
 */
export function resolvePinnedFolderNodes({
  organizationId,
  collections,
  pinnedIds,
}: ResolvePinnedFolderNodesParams): FolderNavNode[] {
  const pinned = new Set<string>(pinnedIds);
  if (pinned.size === 0) {
    return [];
  }

  const pinnedNodes: FolderNavNode[] = [];
  const visit = (nodes: TreeNode<CollectionView>[]) => {
    for (const node of nodes) {
      if (pinned.has(node.node.id)) {
        pinnedNodes.push(toSharedFolderNode(node));
      }
      visit(node.children);
    }
  };
  visit(sharedFolderTree(organizationId, collections));

  return pinnedNodes.sort((a, b) => a.name.localeCompare(b.name));
}

function sharedFolderTree(
  organizationId: OrganizationId,
  collections: CollectionView[],
): TreeNode<CollectionView>[] {
  // `filter` also copies the list, which the tree helper sorts in place.
  return getNestedCollectionTree(
    collections.filter(
      (collection) =>
        collection.organizationId === organizationId && !collection.isDefaultCollection,
    ),
  );
}

function toSharedFolderNode(
  { node, children }: TreeNode<CollectionView>,
  counts?: ReadonlyMap<string, number>,
): FolderNavNode {
  return {
    id: node.id,
    name: sharedFolderName(node),
    route: vaultScopeCommands({
      type: VaultScopeType.Organization,
      organizationId: node.organizationId,
      collectionId: node.id,
    }),
    collection: node,
    itemCount: counts && (counts.get(node.id) ?? 0),
    children: children.map((child) => toSharedFolderNode(child, counts)),
  };
}

/** Every node of the trees, at any depth. */
export function flattenNavNodes(nodes: FolderNavNode[]): FolderNavNode[] {
  return nodes.flatMap((node) => [node, ...flattenNavNodes(node.children)]);
}
