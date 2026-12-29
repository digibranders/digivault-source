import { ChangeDetectionStrategy, Component } from "@angular/core";

/**
 * Holds the form or other content of a landing page, straight on the page without a box.
 *
 * @remarks
 * This component provides:
 * - Content projection for forms, text, or other content
 * - The space below the content
 *
 * Use this component inside `bit-landing-content` to wrap forms, content sections,
 * or any other main content.
 *
 * @example
 * ```html
 * <bit-landing-card>
 *   <form>
 *     <!-- Your form fields here -->
 *   </form>
 * </bit-landing-card>
 * ```
 */
@Component({
  selector: "bit-landing-card",
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./landing-card.component.html",
})
export class LandingCardComponent {}
