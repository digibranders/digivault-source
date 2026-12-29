import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";

import { BitwardenIcon, BitwardenLogo } from "@bitwarden/assets/svg";
import { I18nService } from "@bitwarden/common/platform/abstractions/i18n.service";
import { BitIconButtonComponent, I18nMockService, SvgComponent } from "@bitwarden/components";

import { PopupRouterCacheService } from "../view-cache/popup-router-cache.service";

import { PopupHeaderComponent } from "./popup-header.component";

@Component({
  template: `
    <popup-header
      [pageTitle]="pageTitle()"
      [showBackButton]="showBackButton()"
      [titleHidden]="titleHidden()"
    >
      <span data-testid="default">Default content</span>
      <span slot="search" data-testid="search">Search</span>
      <span slot="end" data-testid="end">Pop out</span>
      <span slot="title-end" data-testid="title-end">3 Sends</span>
      <span slot="title-suffix" data-testid="title-suffix">Switch vault</span>
    </popup-header>
  `,
  imports: [PopupHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestHostComponent {
  readonly pageTitle = signal("Send");
  readonly showBackButton = signal(false);
  readonly titleHidden = signal(false);
}

describe("PopupHeaderComponent", () => {
  let fixture: ComponentFixture<TestHostComponent>;

  const slot = (testId: string) => fixture.nativeElement.querySelector(`[data-testid=${testId}]`);
  const title = (): HTMLElement | null => fixture.nativeElement.querySelector("h1");
  const backButton = () => fixture.debugElement.query(By.directive(BitIconButtonComponent));
  const brand = () => fixture.debugElement.query(By.directive(SvgComponent));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [
        { provide: PopupRouterCacheService, useValue: { back: jest.fn() } },
        {
          provide: I18nService,
          useValue: new I18nMockService({ back: "Back", appLogoLabel: "DigiVault" }),
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
  });

  it("puts every slot in one bar", () => {
    const bar = fixture.nativeElement.querySelector("[data-testid=app-bar]");

    expect(fixture.nativeElement.querySelectorAll("header")).toHaveLength(1);
    for (const name of ["search", "end", "title-end", "title-suffix"]) {
      expect(bar.contains(slot(name))).toBe(true);
    }
  });

  it("drops content without a slot", () => {
    expect(slot("default")).toBeNull();
  });

  it("shows the mark beside a title", () => {
    expect(title()?.textContent).toContain("Send");
    expect(brand().componentInstance.content()).toBe(BitwardenIcon);
  });

  it("shows the full logo without a title", () => {
    fixture.componentInstance.pageTitle.set("");
    fixture.detectChanges();

    expect(title()).toBeNull();
    expect(brand().componentInstance.content()).toBe(BitwardenLogo);
  });

  it("keeps a hidden title for screen readers", () => {
    fixture.componentInstance.titleHidden.set(true);
    fixture.detectChanges();

    expect(title()?.textContent).toContain("Send");
    expect(title()?.classList).toContain("tw-sr-only");
  });

  it("replaces the mark with a back button that suits the dark bar", () => {
    expect(backButton()).toBeNull();

    fixture.componentInstance.showBackButton.set(true);
    fixture.detectChanges();

    expect(brand()).toBeNull();
    expect(backButton().injector.get(BitIconButtonComponent).buttonType()).toBe("side-nav");
  });
});
