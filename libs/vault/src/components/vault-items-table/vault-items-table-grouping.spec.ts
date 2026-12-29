import { TreeNode } from "@bitwarden/common/vault/models/domain/tree-node";
import { CipherView } from "@bitwarden/common/vault/models/view/cipher.view";
import { FolderView } from "@bitwarden/common/vault/models/view/folder.view";

import { cardStrips, folderDepths, groupByFolder } from "./vault-items-table-grouping";

function folder(id: string, children: TreeNode<FolderView>[] = []): TreeNode<FolderView> {
  const node = new TreeNode({ id, name: id } as FolderView, null as never);
  node.children = children;
  return node;
}

const item = (id: string, folderId?: string) => ({ id, folderId }) as CipherView;

/** The layout as text, one entry a line, so a test reads like the screen. */
function draw(
  rows: CipherView[],
  { open = () => true, hideEmpty = false }: { open?: (id: string) => boolean; hideEmpty?: boolean },
) {
  return groupByFolder(rows, {
    folders: [folder("Work", [folder("Clients")]), folder("Home")],
    noFolderName: "No folder",
    open,
    hideEmpty,
    layOut: (items) => items.map((row) => ({ row })),
  }).map((line) => {
    if ("row" in line) {
      return line.row.id;
    }
    return line.block.kind === "folder"
      ? `${[...line.block.path, line.block.name].join("/")} (${line.block.items.length})`
      : line.block.kind;
  });
}

describe("groupByFolder", () => {
  const rows = [item("a", "Clients"), item("b"), item("c", "Work"), item("d", "deleted-folder")];

  it("puts a folder's own items before the folders inside it, and items in no folder last", () => {
    expect(draw(rows, {})).toEqual([
      "Work (2)",
      "c",
      "Work/Clients (1)",
      "a",
      "Home (0)",
      "empty",
      "No folder (2)",
      "b",
      "d",
    ]);
  });

  it("hides everything inside a closed folder, and still counts it", () => {
    expect(draw(rows, { open: (id) => id === "Clients" })).toEqual([
      "Work (2)",
      "Home (0)",
      "No folder (2)",
    ]);
  });

  it("leaves out folders a search emptied", () => {
    expect(draw([item("a", "Clients")], { hideEmpty: true })).toEqual([
      "Work (1)",
      "Work/Clients (1)",
      "a",
    ]);
  });
});

describe("folderDepths", () => {
  it("sets the items of a nested folder in further", () => {
    expect([...folderDepths([folder("Work", [folder("Clients")])])]).toEqual([
      ["Work", 1],
      ["Clients", 2],
    ]);
  });
});

describe("cardStrips", () => {
  const strips = (count: number, width: number) =>
    cardStrips(
      Array.from({ length: count }, (_, i) => item(String(i))),
      { key: "all", indent: 0, width },
    ).map((line) => ("block" in line ? line.block : undefined));

  it("fits as many cards as the width allows, with room under the last strip", () => {
    const blocks = strips(5, 860);

    expect(blocks.map((block) => block?.kind === "cards" && block.items.length)).toEqual([4, 1]);
    expect(blocks.map((block) => block?.height)).toEqual([56, 64]);
  });

  it("still draws one card a strip before the width is known", () => {
    expect(strips(2, 0)).toHaveLength(2);
  });
});
