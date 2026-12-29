import { TestBed } from "@angular/core/testing";
import { mock } from "jest-mock-extended";
import { of } from "rxjs";

import { AccountService } from "@bitwarden/common/auth/abstractions/account.service";
import { I18nService } from "@bitwarden/common/platform/abstractions/i18n.service";
import { LogService } from "@bitwarden/common/platform/abstractions/log.service";
import { CipherService } from "@bitwarden/common/vault/abstractions/cipher.service";
import { CipherRepromptType } from "@bitwarden/common/vault/enums/cipher-reprompt-type";
import { CipherView } from "@bitwarden/common/vault/models/view/cipher.view";
import { ToastOptions, ToastService } from "@bitwarden/components";

import { PasswordRepromptService } from "./password-reprompt.service";
import { VaultFolderMoveService } from "./vault-folder-move.service";

describe("VaultFolderMoveService", () => {
  const cipherService = mock<CipherService>();
  const toastService = mock<ToastService>();
  const passwordRepromptService = mock<PasswordRepromptService>();
  let service: VaultFolderMoveService;

  const work = { id: "work", name: "Work" };

  function cipher(id: string, folderId?: string, reprompt = CipherRepromptType.None): CipherView {
    return { id, folderId, reprompt } as CipherView;
  }

  const lastToast = () => toastService.showToast.mock.lastCall?.[0] as ToastOptions;

  beforeEach(() => {
    jest.resetAllMocks();
    TestBed.configureTestingModule({
      providers: [
        { provide: AccountService, useValue: { activeAccount$: of({ id: "user-1" }) } },
        { provide: CipherService, useValue: cipherService },
        {
          provide: I18nService,
          useValue: { t: (key: string, ...args: unknown[]) => [key, ...args].join(" ") },
        },
        { provide: LogService, useValue: mock<LogService>() },
        { provide: PasswordRepromptService, useValue: passwordRepromptService },
        { provide: ToastService, useValue: toastService },
      ],
    });
    service = TestBed.inject(VaultFolderMoveService);
  });

  it("moves only the items that aren't there already, and names the folder", async () => {
    await service.moveTo([cipher("a"), cipher("b", "work"), cipher("c", "home")], work);

    expect(cipherService.moveManyWithServer).toHaveBeenCalledTimes(1);
    expect(cipherService.moveManyWithServer).toHaveBeenCalledWith(["a", "c"], "work", "user-1");
    expect(lastToast().message).toBe("itemsMovedToFolder 2 Work");
  });

  it("does nothing when every item is there already", async () => {
    await service.moveTo([cipher("a", "work")], work);

    expect(cipherService.moveManyWithServer).not.toHaveBeenCalled();
    expect(toastService.showToast).not.toHaveBeenCalled();
  });

  it("puts each item back in its own folder on undo", async () => {
    await service.moveTo([cipher("a"), cipher("b", "home"), cipher("c", "home")], work);
    cipherService.moveManyWithServer.mockClear();

    await lastToast().action?.run();

    expect(cipherService.moveManyWithServer.mock.calls).toEqual([
      [["a"], null, "user-1"],
      [["b", "c"], "home", "user-1"],
    ]);
  });

  it("leaves a protected item alone when the master password isn't given", async () => {
    passwordRepromptService.showPasswordPrompt.mockResolvedValue(false);

    await service.moveTo([cipher("a", undefined, CipherRepromptType.Password)], work);

    expect(cipherService.moveManyWithServer).not.toHaveBeenCalled();
  });

  it("says so when the move fails, rather than that it worked", async () => {
    cipherService.moveManyWithServer.mockRejectedValue(new Error("offline"));

    await service.moveTo([cipher("a")], work);

    expect(toastService.showToast).toHaveBeenCalledTimes(1);
    expect(lastToast().variant).toBe("error");
  });
});
