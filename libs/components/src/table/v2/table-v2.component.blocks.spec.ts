import { CdkVirtualScrollViewport } from "@angular/cdk/scrolling";
import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";

import { I18nService } from "@bitwarden/common/platform/abstractions/i18n.service";

import { DialogService } from "../../dialog";

import { BitCellDefDirective } from "./bit-cell-def.directive";
import { BitCellComponent } from "./bit-cell.component";
import { BitColumnComponent } from "./bit-column.component";
import { BitHeaderCellComponent } from "./bit-header-cell.component";
import { BitTableBlocksDirective, TableArrange } from "./bit-table-blocks.directive";
import { defineTable } from "./table-def";
import { BitTableV2Component } from "./table-v2.component";

type Row = { id: number; name: string };

/** A 30px heading over each row, which are 50px each. */
const headed: TableArrange<Row> = (rows) =>
  rows.flatMap((row) => [
    { block: { key: `heading-${row.id}`, height: 30, pinned: true } },
    { row },
  ]);

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    BitTableV2Component,
    BitColumnComponent,
    BitCellDefDirective,
    BitHeaderCellComponent,
    BitCellComponent,
    BitTableBlocksDirective,
  ],
  template: `
    <bit-table-v2 [tableDef]="table" height="fill" [virtualRowHeight]="50">
      <ng-template [bitTableBlocks]="arrange()" let-block let-pinned="pinned">
        <span [class]="pinned ? 'held' : 'inline'">{{ block.key }}</span>
      </ng-template>
      <bit-column name="name">
        <bit-header-cell>Name</bit-header-cell>
        <bit-cell *bitCellDef="let row">{{ row.name }}</bit-cell>
      </bit-column>
    </bit-table-v2>
  `,
})
class TestHostComponent {
  readonly rows = signal<Row[]>([
    { id: 1, name: "one" },
    { id: 2, name: "two" },
  ]);
  readonly arrange = signal<TableArrange<Row> | undefined>(headed);
  readonly table = defineTable<Row>(this.rows);
}

describe("BitTableV2Component blocks", () => {
  let fixture: ComponentFixture<TestHostComponent>;

  // Renders within one `detectChanges()`, as JSDOM never resolves the viewport's own deferral.
  const originalNgOnInit = CdkVirtualScrollViewport.prototype.ngOnInit;
  const originalResizeObserver = globalThis.ResizeObserver;
  beforeAll(() => {
    CdkVirtualScrollViewport.prototype.ngOnInit = function (this: CdkVirtualScrollViewport) {
      (this as any)["_viewportSize"] = 400;
      (this as any)["_scrollStrategy"].attach(this);
    };
    globalThis.ResizeObserver = class {
      observe() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });
  afterAll(() => {
    CdkVirtualScrollViewport.prototype.ngOnInit = originalNgOnInit;
    globalThis.ResizeObserver = originalResizeObserver;
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [
        { provide: I18nService, useValue: { t: (key: string) => key } },
        { provide: DialogService, useValue: {} },
      ],
    });
    fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
  });

  const table = () =>
    fixture.debugElement.query(By.directive(BitTableV2Component))
      .componentInstance as BitTableV2Component<Row>;

  function scrollTo(top: number) {
    const body = fixture.debugElement.query(By.directive(CdkVirtualScrollViewport))
      .nativeElement as HTMLElement;
    body.scrollTop = top;
    body.dispatchEvent(new Event("scroll"));
    fixture.detectChanges();
  }

  it("lays blocks out among the rows, at their own heights", () => {
    expect(table()["itemHeights"]()).toEqual([30, 50, 30, 50]);
  });

  it("goes back to plain rows without a layout", () => {
    fixture.componentInstance.arrange.set(undefined);
    fixture.detectChanges();

    expect(table()["itemHeights"]()).toEqual([50, 50]);
  });

  it("holds a scrolled-past block at the top, and lets the next one push it up", () => {
    expect(table()["heldBlock"]()).toBeUndefined();

    scrollTo(20);
    expect(table()["heldBlock"]()).toMatchObject({ block: { key: "heading-1" }, shift: 0 });
    expect(fixture.nativeElement.querySelector(".held").textContent).toBe("heading-1");

    scrollTo(60);
    expect(table()["heldBlock"]()).toMatchObject({ block: { key: "heading-1" }, shift: -10 });

    scrollTo(100);
    expect(table()["heldBlock"]()).toMatchObject({ block: { key: "heading-2" }, shift: 0 });
  });
});
