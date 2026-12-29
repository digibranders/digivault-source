import { ChangeDetectionStrategy, Component } from "@angular/core";

@Component({
  selector: "bit-card-content",
  template: `<div class="tw-p-3"><ng-content></ng-content></div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CardContentComponent {}
