import { booleanAttribute, Directive, HostBinding, input } from "@angular/core";

type TypographyType = "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "body1" | "body2" | "helper";

const styles: Record<TypographyType, string[]> = {
  h1: ["!tw-text-xl", "tw-text-main", "tw-font-semibold"],
  h2: ["!tw-text-lg", "tw-text-main", "tw-font-semibold"],
  h3: ["!tw-text-base", "tw-text-main", "tw-font-semibold"],
  h4: ["!tw-text-base", "tw-text-main", "tw-font-semibold"],
  h5: ["!tw-text-sm", "tw-text-main", "tw-font-semibold"],
  h6: ["!tw-text-xs", "tw-text-main", "tw-font-semibold"],
  body1: ["!tw-text-sm"],
  body2: ["!tw-text-sm"],
  helper: ["!tw-text-xs"],
};

const margins: Record<TypographyType, string[]> = {
  h1: ["tw-mb-2"],
  h2: ["tw-mb-1.5"],
  h3: ["tw-mb-1.5"],
  h4: ["tw-mb-1.5"],
  h5: ["tw-mb-1"],
  h6: ["tw-mb-1"],
  body1: [],
  body2: [],
  helper: [],
};

@Directive({
  selector: "[bitTypography]",
})
export class TypographyDirective {
  readonly bitTypography = input.required<TypographyType>();

  readonly noMargin = input(false, { transform: booleanAttribute });

  @HostBinding("class") get classList() {
    return styles[this.bitTypography()].concat(
      !this.noMargin() ? margins[this.bitTypography()] : [],
    );
  }
}
