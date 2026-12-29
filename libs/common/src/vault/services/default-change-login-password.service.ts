import { Utils } from "../../platform/misc/utils";
import { ChangeLoginPasswordService } from "../abstractions/change-login-password.service";
import { CipherType } from "../enums";
import { CipherView } from "../models/view/cipher.view";

/**
 * Opens the first saved web address. Upstream asks the icon server for a better address and sends
 * it the full one, unencrypted. Vaultwarden has no such endpoint, so that only leaked the address.
 */
export class DefaultChangeLoginPasswordService implements ChangeLoginPasswordService {
  /**
   * @inheritDoc
   */
  async getChangePasswordUrl(cipher: CipherView): Promise<string | null> {
    if (cipher.type !== CipherType.Login || cipher.login == null || !cipher.login.hasUris) {
      return null;
    }

    const url = cipher.login.uris
      .map((m) => Utils.getUrl(m.uri))
      .find((m) => m != null && (m.protocol === "http:" || m.protocol === "https:"));

    return url?.href ?? null;
  }
}
