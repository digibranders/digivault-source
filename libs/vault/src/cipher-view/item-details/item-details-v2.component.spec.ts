import { ChangeDetectionStrategy, Component, ComponentRef, input } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { mock } from "jest-mock-extended";
import { of } from "rxjs";

import {
  CollectionTypes,
  CollectionView,
} from "@bitwarden/common/admin-console/models/collections";
import { Organization } from "@bitwarden/common/admin-console/models/domain/organization";
import { DomainSettingsService } from "@bitwarden/common/autofill/services/domain-settings.service";
import { ConfigService } from "@bitwarden/common/platform/abstractions/config/config.service";
import { EnvironmentService } from "@bitwarden/common/platform/abstractions/environment.service";
import { I18nService } from "@bitwarden/common/platform/abstractions/i18n.service";
import { CollectionId, OrganizationId } from "@bitwarden/common/types/guid";
import { CipherView } from "@bitwarden/common/vault/models/view/cipher.view";
import { FolderView } from "@bitwarden/common/vault/models/view/folder.view";
import { LogService } from "@bitwarden/logging";

import { ITEM_DETAILS_BADGE } from "../../tokens/item-details-badge.token";

import { ItemDetailsV2Component } from "./item-details-v2.component";

@Component({
  selector: "app-stub-state-badge",
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span data-testid="stub-state-badge">{{ cipher().name }}</span>`,
})
class StubStateBadgeComponent {
  readonly cipher = input.required<CipherView>();
  readonly isAdminConsole = input(false);
}

describe("ItemDetailsV2Component", () => {
  let fixture: ComponentFixture<ItemDetailsV2Component>;
  let componentRef: ComponentRef<ItemDetailsV2Component>;

  const cipher = {
    id: "cipher1",
    collectionIds: ["col1", "col2"],
    organizationId: "org1",
    folderId: "folder1",
    name: "cipher name",
  } as CipherView;

  const organization = {
    id: "org1",
    name: "Organization 1",
  } as Organization;

  const collection = {
    id: "col1",
    name: "Collection 1",
  } as CollectionView;

  const collection2 = {
    id: "col2",
    name: "Collection 2",
  } as CollectionView;

  const folder = {
    id: "folder1",
    name: "Folder 1",
  } as FolderView;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ItemDetailsV2Component],
      providers: [
        { provide: LogService, useValue: mock<LogService>() },
        {
          provide: I18nService,
          useValue: { t: (key: string, p1?: string) => (p1 ? `${key} ${p1}` : key) },
        },
        { provide: ConfigService, useValue: { getFeatureFlag$: () => of(false) } },
        {
          provide: EnvironmentService,
          useValue: { environment$: of({ getIconsUrl: () => "https://icons.example.com" }) },
        },
        { provide: DomainSettingsService, useValue: { showFavicons$: of(true) } },
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ItemDetailsV2Component);
    componentRef = fixture.componentRef;
    componentRef.setInput("cipher", cipher);
    componentRef.setInput("organization", organization);
    componentRef.setInput("collections", [collection, collection2]);
    componentRef.setInput("folder", folder);
    fixture.detectChanges();
  });

  /** The rows as "label: value" pairs. */
  function rows(): Record<string, string> {
    return Object.fromEntries(
      fixture.debugElement
        .queryAll(By.css('[data-testid="item-details-row"]'))
        .map(({ nativeElement }) => [
          nativeElement.querySelector("dt").textContent.trim(),
          nativeElement.querySelector("dd").textContent.trim(),
        ]),
    );
  }

  it("shows the vault, shared folders and folder, one row each", () => {
    expect(rows()).toEqual({
      vault: organization.name,
      sharedFolders: `${collection.name}, ${collection2.name}`,
      myFolder: folder.name,
    });
  });

  it("says so in words when a personal item is in no folder", () => {
    componentRef.setInput("cipher", {
      ...cipher,
      organizationId: null,
      collectionIds: [],
      folderId: null,
    } as unknown as CipherView);
    fixture.detectChanges();

    expect(rows()).toEqual({
      vault: "myVault",
      sharedFolders: "notInSharedFolder",
      myFolder: "noneFolder",
    });
  });

  it("does not call an item personal while its organization is unknown", () => {
    componentRef.setInput("organization", undefined);
    fixture.detectChanges();

    expect(rows().vault).toBe("unknown");
  });

  it("names the member's own My items collection from i18n rather than its stored name", () => {
    const myItems = Object.assign(
      new CollectionView({
        id: "col1" as CollectionId,
        organizationId: "org1" as OrganizationId,
        name: "My Items",
      }),
      { type: CollectionTypes.DefaultUserCollection },
    );
    componentRef.setInput("collections", [myItems]);
    fixture.detectChanges();

    expect(rows().sharedFolders).toBe("myItemsV2");
  });

  it("leaves the vault out when `hideOwner` is true", () => {
    componentRef.setInput("hideOwner", true);
    fixture.detectChanges();

    expect(rows()).not.toHaveProperty("vault");
  });

  it("leaves the member's folder out in the Admin Console", () => {
    componentRef.setInput("isAdminConsole", true);
    fixture.detectChanges();

    expect(rows()).not.toHaveProperty("myFolder");
  });
});

describe("ItemDetailsV2Component badge seam (ITEM_DETAILS_BADGE)", () => {
  const cipher = { id: "cipher1", name: "cipher name", collectionIds: [] } as unknown as CipherView;

  async function render(badge: typeof StubStateBadgeComponent | null, isAdminConsole = false) {
    await TestBed.configureTestingModule({
      imports: [ItemDetailsV2Component],
      providers: [
        { provide: LogService, useValue: mock<LogService>() },
        {
          provide: I18nService,
          useValue: { t: (key: string, p1?: string) => (p1 ? `${key} ${p1}` : key) },
        },
        { provide: ConfigService, useValue: { getFeatureFlag$: () => of(false) } },
        {
          provide: EnvironmentService,
          useValue: { environment$: of({ getIconsUrl: () => "https://icons.example.com" }) },
        },
        { provide: DomainSettingsService, useValue: { showFavicons$: of(true) } },
        ...(badge == null ? [] : [{ provide: ITEM_DETAILS_BADGE, useValue: badge }]),
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ItemDetailsV2Component);
    fixture.componentRef.setInput("cipher", cipher);
    fixture.componentRef.setInput("isAdminConsole", isAdminConsole);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => TestBed.resetTestingModule());

  it("shows no badge when no host provides the token", async () => {
    const fixture = await render(null);

    expect(fixture.debugElement.query(By.css("app-stub-state-badge"))).toBeNull();
  });

  it("renders the provided badge", async () => {
    const fixture = await render(StubStateBadgeComponent);

    const badge = fixture.debugElement.query(By.css('[data-testid="stub-state-badge"]'));
    expect(badge.nativeElement.textContent.trim()).toBe(cipher.name);
  });

  it("hands the badge the cipher and isAdminConsole", async () => {
    const fixture = await render(StubStateBadgeComponent, true);

    const badge = fixture.debugElement.query(By.directive(StubStateBadgeComponent))
      .componentInstance as StubStateBadgeComponent;
    expect(badge.cipher()).toBe(cipher);
    expect(badge.isAdminConsole()).toBe(true);
  });
});
