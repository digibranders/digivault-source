import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";

import { I18nService } from "@bitwarden/common/platform/abstractions/i18n.service";
import { CollapseOnScrollDirective, I18nMockService } from "@bitwarden/components";

import { PopupPageComponent } from "./popup-page.component";

@Component({
  template: `
    <popup-page [loading]="loading()" [collapseAboveScrollArea]="collapse()">
      <span slot="above-scroll-area" data-testid="above-scroll-area">Search</span>
      <span data-testid="content">Page content</span>
    </popup-page>
  `,
  imports: [PopupPageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestHostComponent {
  readonly loading = signal(false);
  readonly collapse = signal(true);
}

describe("PopupPageComponent", () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;

  const scrollRegion = (): HTMLElement =>
    fixture.nativeElement.querySelector("[data-testid=popup-layout-scroll-region]");
  /** The element `popup-page` hands to `bitCollapseOnScroll`, which publishes `data-state`. */
  const collapsingRegion = (): HTMLElement => fixture.nativeElement.querySelector("[data-state]");
  /** The wrapper around the collapsing region, which holds the seam when the page opts out. */
  const seamWrapper = (): HTMLElement => collapsingRegion().parentElement!;
  const collapseDirective = (): CollapseOnScrollDirective =>
    fixture.debugElement
      .query(By.directive(CollapseOnScrollDirective))
      .injector.get(CollapseOnScrollDirective);
  /** The positioning wrapper `popup-page` puts around the projected action. */

  const scrollAwayFromTop = (): void => {
    scrollRegion().scrollTop = 100;
    scrollRegion().dispatchEvent(new Event("scroll"));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [
        {
          provide: I18nService,
          useValue: new I18nMockService({ loading: "Loading" }),
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe("above-scroll-area", () => {
    it("hands the region to the collapse directive when opted in", () => {
      // Expanded until something scrolls; the directive owns the collapse itself.
      expect(collapsingRegion().dataset.state).toBe("expanded");
    });

    it("forwards the opt-out to the collapse directive", () => {
      host.collapse.set(false);
      fixture.detectChanges();

      expect(collapseDirective().bitCollapseOnScroll()).toBe(false);
    });

    it("keeps the projected content inside the collapsing row", () => {
      const content = fixture.nativeElement.querySelector("[data-testid=above-scroll-area]");

      expect(collapsingRegion().contains(content)).toBe(true);
    });

    it("grows its own seam on scroll when opted out, since the directive draws none", () => {
      host.collapse.set(false);
      fixture.detectChanges();

      expect(seamWrapper().classList).toContain("tw-border-b");
      expect(seamWrapper().classList).not.toContain("!tw-border-border-base");

      scrollAwayFromTop();

      expect(seamWrapper().classList).toContain("!tw-border-border-base");
    });

    /** The directive's `ownsSeam` gates on the same signal, so a seam here would stack against it. */
    it("leaves the seam to the directive when opted in", () => {
      scrollAwayFromTop();

      expect(seamWrapper().classList).toContain("!tw-border-none");
      expect(seamWrapper().classList).not.toContain("!tw-border-border-base");
    });
  });
});
