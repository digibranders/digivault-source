import { ChangeDetectionStrategy, Component, computed, input, output } from "@angular/core";

import { I18nPipe } from "@bitwarden/ui-common";

import { IconButtonModule } from "../icon-button";
import { LinkModule } from "../link";

export type ToastVariant = "success" | "error" | "info" | "warning";

/** Status sits in the icon and the progress line; the toast itself stays a plain surface. */
const variants: Record<ToastVariant, { icon: string; progress: string }> = {
  success: { icon: "bwi-check-circle tw-text-fg-success", progress: "tw-bg-bg-success" },
  error: { icon: "bwi-error tw-text-fg-danger", progress: "tw-bg-bg-danger" },
  info: { icon: "bwi-info-circle tw-text-fg-body-subtle", progress: "tw-bg-bg-gray-strong" },
  warning: { icon: "bwi-exclamation-triangle tw-text-fg-warning", progress: "tw-bg-bg-warning" },
};

export type ToastAction = {
  /** Already localized. */
  readonly label: string;
  readonly run: () => void | Promise<void>;
};

@Component({
  selector: "bit-toast",
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "toast.component.html",
  imports: [I18nPipe, IconButtonModule, LinkModule],
})
export class ToastComponent {
  readonly variant = input<ToastVariant>("info");

  /**
   * The message to display
   *
   * Pass an array to render multiple paragraphs.
   **/
  readonly message = input.required<string | string[]>();

  /** An optional title to display over the message. */
  readonly title = input<string>();

  /** An optional button beside the message. */
  readonly action = input<ToastAction>();

  /**
   * The percent width of the progress bar, from 0-100
   **/
  readonly progressWidth = input(0);

  /** Emits when the user presses the close button */
  readonly onClose = output<void>();

  protected readonly style = computed(() => variants[this.variant()]);

  protected readonly messageArray = computed(() => {
    const message = this.message();
    return Array.isArray(message) ? message : [message];
  });

  protected runAction(action: ToastAction): void {
    this.onClose.emit();
    void action.run();
  }
}
