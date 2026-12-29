import { ChangeDetectionStrategy, Component, inject } from "@angular/core";

import { JslibModule } from "@bitwarden/angular/jslib.module";
import {
  ButtonModule,
  CenterPositionStrategy,
  DialogModule,
  DialogRef,
  DialogService,
} from "@bitwarden/components";

/**
 * Warns about malicious sites before the browser login pop-up prompt setting is turned on.
 * Closes with `true` when the user chooses to turn the setting on.
 */
@Component({
  templateUrl: "http-authentication-warning-dialog.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonModule, DialogModule, JslibModule],
})
export class HTTPAuthenticationWarningDialogComponent {
  private readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);

  protected turnOn() {
    void this.dialogRef.close(true);
  }

  protected cancel() {
    void this.dialogRef.close(false);
  }

  /**
   * Opens the dialog. Escape and clicking outside close it without a result, which leaves the
   * setting off.
   */
  static open(dialogService: DialogService): DialogRef<boolean> {
    return dialogService.open<boolean>(HTTPAuthenticationWarningDialogComponent, {
      positionStrategy: new CenterPositionStrategy(),
    });
  }
}
