import { Directive, TemplateRef, inject, input } from "@angular/core";

/** A full-width band in the table body that isn't a data row, e.g. a folder heading. */
export interface TableBlock {
  /** Unique in the table, and never equal to a row's `trackBy` value. */
  readonly key: string;
  /** The exact height in pixels. A virtualized body positions everything below by it. */
  readonly height: number;
  /** Holds the block at the top of a virtualized body until the next pinned block replaces it. */
  readonly pinned?: boolean;
}

/** One line of the body: a data row, or a {@link TableBlock}. */
export type TableLine<T, B extends TableBlock = TableBlock> =
  { readonly row: T } | { readonly block: B };

/** Lays the filtered and sorted rows out among blocks. A row it leaves out isn't drawn. */
export type TableArrange<T, B extends TableBlock = TableBlock> = (
  rows: readonly T[],
) => readonly TableLine<T, B>[];

/** `pinned` marks the copy held at the top, so a template can leave element IDs off it. */
export type TableBlockContext<B extends TableBlock> = {
  readonly $implicit: B;
  readonly pinned: boolean;
};

/**
 * Puts full-width blocks between the rows of a `bit-table-v2`, and draws each with this template.
 * Rows left out of the layout still count, and stay selected and selectable.
 *
 * @example
 * ```html
 * <ng-template [bitTableBlocks]="arrange()" let-block let-pinned="pinned">
 *   {{ block.title }}
 * </ng-template>
 * ```
 */
@Directive({ selector: "ng-template[bitTableBlocks]" })
export class BitTableBlocksDirective<T = unknown, B extends TableBlock = TableBlock> {
  /** The layout. `undefined` draws the rows on their own. */
  readonly bitTableBlocks = input.required<TableArrange<T, B> | undefined>();

  readonly template = inject<TemplateRef<TableBlockContext<B>>>(TemplateRef);

  static ngTemplateContextGuard<T, B extends TableBlock>(
    _dir: BitTableBlocksDirective<T, B>,
    ctx: unknown,
  ): ctx is TableBlockContext<B> {
    return true;
  }
}
