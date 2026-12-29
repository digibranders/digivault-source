import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";

import { FeatureFlag } from "@bitwarden/common/enums/feature-flag.enum";
import { ConfigService } from "@bitwarden/common/platform/abstractions/config/config.service";
import { DialogService, NavigationModule } from "@bitwarden/components";
import { I18nPipe } from "@bitwarden/ui-common";

import { SettingsDialogComponent } from "../settings-dialog.component";

import { SETTINGS_PAGES } from "./settings-pages";

/** Side nav entry for settings: a group of pages, or the settings dialog while the pages are off. */
@Component({
  selector: "app-settings-nav",
  templateUrl: "./settings-nav.component.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NavigationModule, I18nPipe],
})
export class SettingsNavComponent {
  private readonly configService = inject(ConfigService);
  private readonly dialogService = inject(DialogService);

  // TODO: PM-49347 - remove the flag check with pm-47260-desktop-settings-pages
  protected readonly enabled = toSignal(
    this.configService.getFeatureFlag$(FeatureFlag.PM47260_DesktopSettingsPages),
    { initialValue: false },
  );

  protected readonly pages = SETTINGS_PAGES;

  protected openSettingsDialog() {
    SettingsDialogComponent.open(this.dialogService);
  }
}
