import { TreeNode } from "@bitwarden/common/vault/models/domain/tree-node";
import { FolderView } from "@bitwarden/common/vault/models/view/folder.view";
import { CipherViewLike } from "@bitwarden/common/vault/utils/cipher-view-like-utils";
import { TableBlock, TableLine } from "@bitwarden/components";

import { NO_FOLDER } from "../../utils/vault-filter-predicates";
import { VAULT_TABLE_ROW_HEIGHT } from "../vault-table-sizing";

/** How far (px) each level of folders is set in from the one above it. */
export const FOLDER_INDENT = 20;

/** The narrowest (px) a card gets before its strip drops one. */
const CARD_MIN_WIDTH = 204;

/** The gap (px) between cards, and above each strip of them. Matches `tw-gap-2`. */
const CARD_GAP = 8;

/** Height (px) of a card. Matches the card's `tw-h-12`. */
const CARD_HEIGHT = 48;

/** A folder's heading. */
export type VaultFolderBlock<C> = TableBlock & {
  readonly kind: "folder";
  /** The folder's id, or {@link NO_FOLDER} for the items that are in none. */
  readonly folderId: string;
  readonly name: string;
  /** The names of the folders it is inside, outermost first. */
  readonly path: readonly string[];
  readonly open: boolean;
  /** Every item in it, those in the folders inside it included. */
  readonly items: readonly C[];
  /** The ids of all the folders inside it. */
  readonly inner: readonly string[];
};

/** The line an open folder shows in place of items. */
export type VaultEmptyFolderBlock = TableBlock & {
  readonly kind: "empty";
  readonly folderId: string;
  readonly indent: number;
};

/** One strip of cards. */
export type VaultCardsBlock<C> = TableBlock & {
  readonly kind: "cards";
  readonly items: readonly C[];
  /** How many cards the strip has room for. The last strip can hold fewer. */
  readonly columns: number;
  readonly indent: number;
};

export type VaultItemsBlock<C> = VaultFolderBlock<C> | VaultEmptyFolderBlock | VaultCardsBlock<C>;

type Lines<C> = TableLine<C, VaultItemsBlock<C>>[];

/** The ids of every folder in `nodes`, at any depth. */
export function folderIds(nodes: readonly TreeNode<FolderView>[]): string[] {
  return nodes.flatMap((node) => [node.node.id, ...folderIds(node.children)]);
}

/** How deep each folder's items sit, by folder id. A top-level folder's items are at 1. */
export function folderDepths(
  nodes: readonly TreeNode<FolderView>[],
  depth = 1,
): Map<string, number> {
  return new Map(
    nodes.flatMap((node) => [[node.node.id, depth], ...folderDepths(node.children, depth + 1)]),
  );
}

/** Lays `items` out as strips of cards that fill `width`. `key` tells one folder's from another's. */
export function cardStrips<C>(
  items: readonly C[],
  { key, indent, width }: { key: string; indent: number; width: number },
): Lines<C> {
  const room = width - indent - CARD_GAP;
  const columns = Math.max(1, Math.floor(room / (CARD_MIN_WIDTH + CARD_GAP)));
  const lines: Lines<C> = [];
  for (let start = 0; start < items.length; start += columns) {
    const last = start + columns >= items.length;
    lines.push({
      block: {
        kind: "cards",
        key: `cards-${key}-${start}`,
        height: CARD_HEIGHT + CARD_GAP * (last ? 2 : 1),
        items: items.slice(start, start + columns),
        columns,
        indent,
      },
    });
  }
  return lines;
}

/**
 * Lays `rows` out under their folders: a heading, the folder's own items, then the folders inside
 * it. Items in no folder, or in one that isn't in `folders`, come last.
 */
export function groupByFolder<C extends CipherViewLike>(
  rows: readonly C[],
  options: {
    readonly folders: readonly TreeNode<FolderView>[];
    readonly noFolderName: string;
    readonly open: (folderId: string) => boolean;
    /** Leaves out folders with no items, for when a search or filter is what emptied them. */
    readonly hideEmpty: boolean;
    readonly layOut: (items: readonly C[], folderId: string, depth: number) => Lines<C>;
  },
): Lines<C> {
  const known = new Set(folderIds(options.folders));
  const byFolder = new Map<string, C[]>();
  for (const row of rows) {
    const id = String(row.folderId);
    const folderId = known.has(id) ? id : NO_FOLDER;
    const items = byFolder.get(folderId);
    if (items == null) {
      byFolder.set(folderId, [row]);
    } else {
      items.push(row);
    }
  }

  const group = (
    folderId: string,
    name: string,
    path: readonly string[],
    children: readonly TreeNode<FolderView>[],
  ): { items: readonly C[]; lines: Lines<C> } => {
    const own = byFolder.get(folderId) ?? [];
    const inside = children.map((child) =>
      group(child.node.id, child.node.name, [...path, name], child.children),
    );
    const items = [...own, ...inside.flatMap((child) => child.items)];
    if (items.length === 0 && options.hideEmpty) {
      return { items, lines: [] };
    }

    const open = options.open(folderId);
    const lines: Lines<C> = [
      {
        block: {
          kind: "folder",
          key: `folder-${folderId}`,
          height: VAULT_TABLE_ROW_HEIGHT,
          pinned: true,
          folderId,
          name,
          path,
          open,
          items,
          inner: folderIds(children),
        },
      },
    ];
    if (open && own.length === 0 && children.length === 0) {
      lines.push({
        block: {
          kind: "empty",
          key: `empty-${folderId}`,
          height: VAULT_TABLE_ROW_HEIGHT,
          folderId,
          indent: (path.length + 1) * FOLDER_INDENT,
        },
      });
    } else if (open) {
      lines.push(...options.layOut(own, folderId, path.length + 1));
      lines.push(...inside.flatMap((child) => child.lines));
    }
    return { items, lines };
  };

  const folders = options.folders.flatMap(
    (folder) => group(folder.node.id, folder.node.name, [], folder.children).lines,
  );
  return byFolder.has(NO_FOLDER)
    ? [...folders, ...group(NO_FOLDER, options.noFolderName, [], []).lines]
    : folders;
}
