import { ChangeDetectionStrategy, Component, booleanAttribute, inject, input } from "@angular/core";

import { JslibModule } from "@bitwarden/angular/jslib.module";
import { BitwardenIcon, BitwardenLogo, BitwardenLogoBeta } from "@bitwarden/assets/svg";
import { flagEnabled } from "@bitwarden/common/platform/misc/flags";
import {
  AsyncActionsModule,
  FunctionReturningAwaitable,
  IconButtonModule,
  SvgModule,
  TypographyModule,
} from "@bitwarden/components";

import { PopupRouterCacheService } from "../view-cache/popup-router-cache.service";

/** The popup's one header bar: back button or logo, the page title, and the page's controls. */
@Component({
  selector: "popup-header",
  templateUrl: "popup-header.component.html",
  imports: [TypographyModule, IconButtonModule, JslibModule, AsyncActionsModule, SvgModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PopupHeaderComponent {
  private readonly popupRouterCacheService = inject(PopupRouterCacheService);

  protected readonly logo = flagEnabled("prereleaseBuild") ? BitwardenLogoBeta : BitwardenLogo;
  protected readonly mark = BitwardenIcon;

  /** Display the back button, which uses Location.back() to go back one page in history */
  readonly showBackButton = input(false, { transform: booleanAttribute });

  /** Title string that will be inserted as an h1. Without one, the bar shows the full logo. */
  readonly pageTitle = input.required<string | undefined>();

  /** Keep the title for screen readers only, for a page whose `search` slot takes its place. */
  readonly titleHidden = input(false, { transform: booleanAttribute });

  /**
   * Async action that occurs when clicking the back button
   *
   * If unset, will call `location.back()`
   **/
  readonly backAction = input<FunctionReturningAwaitable>(async () => {
    return this.popupRouterCacheService.back();
  });
}
