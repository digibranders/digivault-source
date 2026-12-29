import { ChangeDetectionStrategy, Component } from "@angular/core";

import { BaseCardDirective } from "./base-card/base-card.directive";

/**
 * A basic bordered container with assumed padding. Use for grouping related content into a single
 * block.
 *
 * Reach for `bit-card-segmented` instead when the content is multiple rows or sections separated by
 * full-width dividers.
 */
@Component({
  selector: "bit-card",
  template: `<ng-content></ng-content>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    // Inside a section the heading already names the group, so the box around it goes.
    class:
      "tw-p-3 [section_&]:tw-border-0 [section_&]:tw-bg-transparent [section_&]:tw-px-1 [section_&]:tw-pb-0 [section_&]:tw-pt-1.5",
  },
  hostDirectives: [BaseCardDirective],
})
export class CardComponent {}
