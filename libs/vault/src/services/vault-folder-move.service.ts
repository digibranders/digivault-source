import { inject, Injectable } from "@angular/core";
import { firstValueFrom } from "rxjs";

import { AccountService } from "@bitwarden/common/auth/abstractions/account.service";
import { getUserId } from "@bitwarden/common/auth/services/account.service";
import { I18nService } from "@bitwarden/common/platform/abstractions/i18n.service";
import { LogService } from "@bitwarden/common/platform/abstractions/log.service";
import { CipherId } from "@bitwarden/common/types/guid";
import { CipherService } from "@bitwarden/common/vault/abstractions/cipher.service";
import { CipherRepromptType } from "@bitwarden/common/vault/enums/cipher-reprompt-type";
import { CipherViewLike } from "@bitwarden/common/vault/utils/cipher-view-like-utils";
import { ToastService } from "@bitwarden/components";

import { PasswordRepromptService } from "./password-reprompt.service";

/** An item and the folder it is in now, which undoing a move puts it back into. */
export type FolderMoveItem = {
  readonly id: string;
  readonly folderId?: string | null;
};

export type FolderMoveTarget = {
  /** `undefined` takes the items out of their folder. */
  readonly id: string | undefined;
  readonly name: string;
};

/** Long enough (ms) to notice a wrong move and take it back. */
const UNDO_TIMEOUT = 10_000;

/** Moves items between the user's own folders, and offers to undo it. */
@Injectable({ providedIn: "root" })
export class VaultFolderMoveService {
  private readonly accountService = inject(AccountService);
  private readonly cipherService = inject(CipherService);
  private readonly i18nService = inject(I18nService);
  private readonly logService = inject(LogService);
  private readonly passwordRepromptService = inject(PasswordRepromptService);
  private readonly toastService = inject(ToastService);

  /**
   * Moves dragged items, asking for the master password first if one of them needs it. Leaves out
   * the ones already there, and reports a failure itself.
   */
  async moveTo(ciphers: readonly CipherViewLike[], target: FolderMoveTarget): Promise<void> {
    const items = ciphers
      .map((cipher) => ({
        id: String(cipher.id),
        folderId: cipher.folderId ? String(cipher.folderId) : undefined,
      }))
      .filter((item) => item.folderId !== target.id);
    if (items.length === 0) {
      return;
    }
    if (
      ciphers.some((cipher) => cipher.reprompt !== CipherRepromptType.None) &&
      !(await this.passwordRepromptService.showPasswordPrompt())
    ) {
      return;
    }
    await this.orReport(() => this.move(items, target));
  }

  /** Moves items, then says so with an Undo. Rejects if the move fails. */
  async move(items: readonly FolderMoveItem[], target: FolderMoveTarget): Promise<void> {
    await this.send(items, target.id);
    this.toastService.showToast({
      variant: "success",
      message:
        items.length === 1
          ? this.i18nService.t("itemMovedToFolder", target.name)
          : this.i18nService.t("itemsMovedToFolder", items.length, target.name),
      timeout: UNDO_TIMEOUT,
      action: {
        label: this.i18nService.t("undo"),
        run: () => this.orReport(() => this.undo(items)),
      },
    });
  }

  private async undo(items: readonly FolderMoveItem[]): Promise<void> {
    for (const folderId of new Set(items.map((item) => item.folderId || undefined))) {
      await this.send(
        items.filter((item) => (item.folderId || undefined) === folderId),
        folderId,
      );
    }
  }

  private async send(
    items: readonly FolderMoveItem[],
    folderId: string | undefined,
  ): Promise<void> {
    const userId = await firstValueFrom(this.accountService.activeAccount$.pipe(getUserId));
    await this.cipherService.moveManyWithServer(
      items.map((item) => item.id as CipherId),
      folderId ?? null,
      userId,
    );
  }

  private async orReport(run: () => Promise<void>): Promise<void> {
    try {
      await run();
    } catch (e) {
      this.logService.error("Error moving items to a folder", e);
      this.toastService.showToast({
        variant: "error",
        message: this.i18nService.t("errorOccurred"),
      });
    }
  }
}
