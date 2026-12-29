import { ChangeDetectionStrategy, Component } from "@angular/core";

import { A11yTitleDirective, LinkModule, PopoverModule } from "@bitwarden/components";
import { I18nPipe } from "@bitwarden/ui-common";

@Component({
  selector: "autofill-fill-assist-popover",
  templateUrl: "./fill-assist-popover.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A11yTitleDirective, PopoverModule, I18nPipe, LinkModule],
})
export class FillAssistPopoverComponent {}
