import { Directive, HostBinding } from "@angular/core";

@Directive({
  selector: "th[bitCell], td[bitCell]",
})
export class CellDirective {
  @HostBinding("class") get classList() {
    return [
      "tw-px-2",
      "tw-py-1.5",
      "tw-text-sm/5",
      "has-[[biticonbutton],[type=checkbox],bit-avatar]:tw-py-1",
    ];
  }
}
