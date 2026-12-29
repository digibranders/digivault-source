import { ChangeDetectionStrategy, Component, inject } from "@angular/core";

import { UnionOfValues } from "@bitwarden/common/vault/types/union-of-values";
import {
  ButtonModule,
  CenterPositionStrategy,
  DialogModule,
  DialogRef,
  DialogService,
  IconModule,
} from "@bitwarden/components";
import { I18nPipe } from "@bitwarden/ui-common";

export const FillAssistDefaultOnDialogResult = Object.freeze({
  Dismissed: "dismissed",
  GoToSettings: "go-to-settings",
} as const);

export type FillAssistDefaultOnDialogResultType = UnionOfValues<
  typeof FillAssistDefaultOnDialogResult
>;

@Component({
  templateUrl: "./fill-assist-default-on-dialog.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonModule, DialogModule, IconModule, I18nPipe],
})
export class FillAssistDefaultOnDialogComponent {
  private readonly dialogRef = inject(DialogRef<FillAssistDefaultOnDialogResultType>);

  protected dismiss() {
    void this.dialogRef.close(FillAssistDefaultOnDialogResult.Dismissed);
  }

  protected goToSettings() {
    void this.dialogRef.close(FillAssistDefaultOnDialogResult.GoToSettings);
  }

  static open(dialogService: DialogService) {
    return dialogService.open<FillAssistDefaultOnDialogResultType>(
      FillAssistDefaultOnDialogComponent,
      {
        positionStrategy: new CenterPositionStrategy(),
      },
    );
  }
}
