import { ChangeDetectionStrategy, Component } from "@angular/core";

/** Lays out the read-only `bit-form-field`s inside it as label and value rows, one line each. */
@Component({
  selector: "read-only-cipher-card",
  template: "<ng-content></ng-content>",
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    // A long note scrolls past its label (the `textarea` classes), which stays level with the first line.
    class:
      "tw-block [&_bit-form-field]:!tw-mb-0 [&_bit-form-field>div]:tw-grid [&_bit-form-field>div]:tw-grid-cols-[7rem_minmax(0,1fr)] [&_bit-form-field>div]:tw-items-center [&_bit-form-field>div]:tw-gap-x-2 [&_bit-form-field>div]:tw-rounded-md [&_bit-form-field>div]:tw-ps-2 [&_bit-form-field>div:hover]:tw-bg-bg-hover [&_bit-form-field>div>label]:tw-mb-0 [&_bit-form-field>div>label]:tw-font-normal [&_bit-form-field>div>label]:tw-text-fg-body-subtle [&_bit-form-field>div>label:has(+div_textarea)]:tw-self-start [&_bit-form-field>div>label:has(+div_textarea)]:tw-pt-2 [&_bit-hint]:tw-col-start-2",
  },
})
export class ReadOnlyCipherCardComponent {}
