import { BehaviorSubject } from "rxjs";

import { AuthService } from "@bitwarden/common/auth/abstractions/auth.service";
import { AuthenticationStatus } from "@bitwarden/common/auth/enums/authentication-status";

import AutofillField from "../models/autofill-field";
import AutofillPageDetails from "../models/autofill-page-details";
import { createChromeTabMock } from "../spec/autofill-mocks";

import { PageDetail } from "./abstractions/autofill.service";
import { EnteredUsernameService } from "./entered-username.service";
import { InlineMenuFieldQualificationService } from "./inline-menu-field-qualification.service";

describe("EnteredUsernameService", () => {
  const emailPage = createChromeTabMock({ id: 1, url: "https://accounts.example.com/identifier" });
  const passwordPage = createChromeTabMock({ id: 1, url: "https://login.example.com/password" });
  let activeAccountStatus$: BehaviorSubject<AuthenticationStatus>;
  let service: EnteredUsernameService;

  beforeEach(() => {
    activeAccountStatus$ = new BehaviorSubject<AuthenticationStatus>(AuthenticationStatus.Unlocked);
    service = new EnteredUsernameService(
      { activeAccountStatus$ } as unknown as AuthService,
      new InlineMenuFieldQualificationService(),
    );
    service.remember(emailPage, "jane@example.com");
  });

  it("returns the username on the next page of the same site", () => {
    expect(service.getRemembered(passwordPage)).toBe("jane@example.com");
  });

  it("does not return it to another tab", () => {
    expect(service.getRemembered({ ...passwordPage, id: 2 })).toBeUndefined();
  });

  it("does not return it to another site in the same tab", () => {
    const otherSite = { ...passwordPage, url: "https://example.org/password" };

    expect(service.getRemembered(otherSite)).toBeUndefined();
  });

  it("forgets it when the username field is emptied", () => {
    service.remember(emailPage, " ");

    expect(service.getRemembered(passwordPage)).toBeUndefined();
  });

  it("keeps it while the tab moves within the site", () => {
    service.forgetUnlessOnSameSite(1, "https://login.example.com/password");

    expect(service.getRemembered(passwordPage)).toBe("jane@example.com");
  });

  it("forgets it for good when the tab leaves the site", () => {
    service.forgetUnlessOnSameSite(1, "https://example.org");

    expect(service.getRemembered(passwordPage)).toBeUndefined();
  });

  it("forgets it when the tab closes", () => {
    service.forgetUnlessOnSameSite(1, undefined);

    expect(service.getRemembered(passwordPage)).toBeUndefined();
  });

  it("forgets it when the vault locks", () => {
    activeAccountStatus$.next(AuthenticationStatus.Locked);

    expect(service.getRemembered(passwordPage)).toBeUndefined();
  });

  describe("getForPage", () => {
    const pageDetails = (fields: Partial<AutofillField>[]): PageDetail[] => [
      {
        frameId: 0,
        tab: passwordPage,
        details: { fields } as unknown as AutofillPageDetails,
      } as PageDetail,
    ];
    const password = { type: "password", viewable: true };

    it("prefers the username on the page", () => {
      const email = { type: "email", htmlName: "email", viewable: true, value: "john@example.com" };

      expect(service.getForPage(passwordPage, pageDetails([email, password]))).toBe(
        "john@example.com",
      );
    });

    it("does not fall back to the remembered one while the page's username field is empty", () => {
      const email = { type: "email", htmlName: "email", viewable: true, value: "" };

      expect(service.getForPage(passwordPage, pageDetails([email, password]))).toBe("");
    });

    it("falls back to the remembered one when the page has no username field", () => {
      expect(service.getForPage(passwordPage, pageDetails([password]))).toBe("jane@example.com");
    });
  });
});
