import { signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { Observable, tap } from "rxjs";

import { I18nService } from "@bitwarden/common/platform/abstractions/i18n.service";

import { VaultPopupListTableService } from "../../../services/vault-popup-list-table.service";

import { VaultSearchComponent } from "./vault-search.component";

describe("VaultSearchComponent", () => {
  const searchText = signal("");
  const applied = jest.fn();
  let fixture: ComponentFixture<VaultSearchComponent>;

  const field = (): HTMLInputElement => fixture.nativeElement.querySelector("input");

  beforeEach(async () => {
    searchText.set("");
    applied.mockClear();

    await TestBed.configureTestingModule({
      imports: [VaultSearchComponent],
      providers: [
        {
          provide: VaultPopupListTableService,
          useValue: {
            searchText,
            applyFilterOnInput: (text$: Observable<string>) => text$.pipe(tap(applied)),
          },
        },
        {
          provide: I18nService,
          useValue: { t: (key: string, ...args: string[]) => [key, ...args].join(" ").trim() },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(VaultSearchComponent);
    fixture.componentRef.setInput("itemCount", 248);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it("says how many items it searches", () => {
    expect(field().placeholder).toBe("searchItemCount 248");
  });

  it("applies what is typed", () => {
    field().value = "git";
    field().dispatchEvent(new Event("input"));

    expect(applied).toHaveBeenLastCalledWith("git");
  });

  /** A vault switch rebuilds the page, which must not keep the previous vault's text. */
  it("follows the text applied to the vault in view", async () => {
    searchText.set("restored");
    fixture.detectChanges();
    await fixture.whenStable();
    expect(field().value).toBe("restored");

    searchText.set("");
    fixture.detectChanges();
    await fixture.whenStable();
    expect(field().value).toBe("");
  });
});
