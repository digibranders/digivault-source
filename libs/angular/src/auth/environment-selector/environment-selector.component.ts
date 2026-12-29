import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { map } from "rxjs";

import { EnvironmentService } from "@bitwarden/common/platform/abstractions/environment.service";
import { I18nService } from "@bitwarden/common/platform/abstractions/i18n.service";
import { DialogService, LinkModule, ToastService, TypographyModule } from "@bitwarden/components";
import { I18nPipe } from "@bitwarden/ui-common";

import { SelfHostedEnvConfigDialogComponent } from "../self-hosted-env-config-dialog";

/** Names the server in use and opens its address for editing. DigiVault has no cloud regions. */
@Component({
  selector: "environment-selector",
  templateUrl: "environment-selector.component.html",
  imports: [I18nPipe, LinkModule, TypographyModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EnvironmentSelectorComponent {
  private readonly dialogService = inject(DialogService);
  private readonly toastService = inject(ToastService);
  private readonly i18nService = inject(I18nService);

  protected readonly hostname = toSignal(
    inject(EnvironmentService).globalEnvironment$.pipe(map((env) => env.getHostname())),
  );

  protected async changeServer() {
    if (await SelfHostedEnvConfigDialogComponent.open(this.dialogService)) {
      this.toastService.showToast({
        variant: "success",
        message: this.i18nService.t("environmentSaved"),
      });
    }
  }
}
