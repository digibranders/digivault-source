import { filter } from "rxjs";

import { AuthService } from "@bitwarden/common/auth/abstractions/auth.service";
import { AuthenticationStatus } from "@bitwarden/common/auth/enums/authentication-status";
import { Utils } from "@bitwarden/common/platform/misc/utils";

import { findEnteredUsernameInPageDetails } from "../utils/entered-username-utils";

import { PageDetail } from "./abstractions/autofill.service";
import { InlineMenuFieldQualificationService } from "./abstractions/inline-menu-field-qualifications.service";

/**
 * Knows which username the user is signing in with, so Autofill can offer that login first.
 *
 * Some sites ask for the username on one page and the password on the next. The username is
 * remembered between the two for its tab and site, in memory only. It is dropped when the tab
 * closes or leaves the site, and when the vault locks.
 *
 * shortcut: a service worker restart also drops it, move it to session storage if that shows
 */
export class EnteredUsernameService {
  private readonly rememberedByTab = new Map<number, { username: string; site: string }>();

  constructor(
    authService: AuthService,
    private inlineMenuFieldQualificationService: InlineMenuFieldQualificationService,
  ) {
    authService.activeAccountStatus$
      .pipe(filter((status) => status !== AuthenticationStatus.Unlocked))
      .subscribe(() => this.rememberedByTab.clear());
  }

  /** Remembers the username for the tab. An empty username forgets the earlier one. */
  remember(tab: chrome.tabs.Tab, username: string): void {
    const site = Utils.getDomain(tab.url);
    if (tab.id == null || !site) {
      return;
    }

    if (!username.trim()) {
      this.rememberedByTab.delete(tab.id);
      return;
    }

    this.rememberedByTab.set(tab.id, { username, site });
  }

  /** The username remembered for the tab, while the tab is on the site it was entered on. */
  getRemembered(tab: chrome.tabs.Tab): string | undefined {
    const remembered = tab.id == null ? undefined : this.rememberedByTab.get(tab.id);
    return remembered?.site === Utils.getDomain(tab.url) ? remembered?.username : undefined;
  }

  /**
   * The username entered on the page, else the one remembered from an earlier page.
   *
   * @returns An empty string while the page's own username field is empty.
   */
  getForPage(tab: chrome.tabs.Tab, pageDetails: PageDetail[]): string | undefined {
    return (
      findEnteredUsernameInPageDetails(
        pageDetails,
        this.inlineMenuFieldQualificationService.isUsernameField,
      ) ?? this.getRemembered(tab)
    );
  }

  /**
   * Forgets the tab's username once the tab leaves the site.
   *
   * @param tabId - The tab that navigated or closed.
   * @param url - The page the tab is on now, or `undefined` when it closed.
   */
  forgetUnlessOnSameSite(tabId: number, url: string | undefined): void {
    if (this.rememberedByTab.get(tabId)?.site !== Utils.getDomain(url)) {
      this.rememberedByTab.delete(tabId);
    }
  }
}
