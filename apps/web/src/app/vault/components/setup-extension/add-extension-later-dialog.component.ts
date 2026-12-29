import { Component, inject } from "@angular/core";
import { RouterModule } from "@angular/router";

import { JslibModule } from "@bitwarden/angular/jslib.module";
import { EXTENSION_INSTALL_URL } from "@bitwarden/common/vault/utils/extension-install-url";
import {
  ButtonComponent,
  DIALOG_DATA,
  DialogModule,
  TypographyModule,
} from "@bitwarden/components";

export type AddExtensionLaterDialogData = {
  /** Method invoked when the dialog is dismissed */
  onDismiss: () => void;
};

// FIXME(https://bitwarden.atlassian.net/browse/CL-764): Migrate to OnPush
// eslint-disable-next-line @angular-eslint/prefer-on-push-component-change-detection
@Component({
  selector: "vault-add-extension-later-dialog",
  templateUrl: "./add-extension-later-dialog.component.html",
  imports: [DialogModule, JslibModule, TypographyModule, ButtonComponent, RouterModule],
})
export class AddExtensionLaterDialogComponent {
  private data: AddExtensionLaterDialogData = inject(DIALOG_DATA);

  /** The page that offers the extension for each browser */
  protected readonly webStoreUrl = EXTENSION_INSTALL_URL;

  async dismissExtensionPage() {
    this.data.onDismiss();
  }
}
