import { Component } from "@angular/core";

import { JslibModule } from "@bitwarden/angular/jslib.module";
import { LinkModule, PopoverModule } from "@bitwarden/components";

// FIXME(https://bitwarden.atlassian.net/browse/CL-764): Migrate to OnPush
// eslint-disable-next-line @angular-eslint/prefer-on-push-component-change-detection
@Component({
  selector: "show-quick-copy-actions-details-popover",
  templateUrl: "./show-quick-copy-actions-details-popover.component.html",
  imports: [PopoverModule, JslibModule, LinkModule],
})
export class ShowQuickCopyActionsDetailsPopoverComponent {}
