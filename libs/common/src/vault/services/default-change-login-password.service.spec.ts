import { CipherType } from "../enums";
import { CipherView } from "../models/view/cipher.view";
import { LoginUriView } from "../models/view/login-uri.view";
import { LoginView } from "../models/view/login.view";

import { DefaultChangeLoginPasswordService } from "./default-change-login-password.service";

const loginWith = (...uris: string[]) =>
  ({
    type: CipherType.Login,
    login: Object.assign(new LoginView(), { uris: uris.map((uri) => ({ uri }) as LoginUriView) }),
  }) as CipherView;

describe("DefaultChangeLoginPasswordService", () => {
  const service = new DefaultChangeLoginPasswordService();

  it.each([
    ["other item types", { type: CipherType.Card } as CipherView],
    ["a missing login", { type: CipherType.Login, login: null } as unknown as CipherView],
    ["logins without addresses", loginWith()],
    ["logins without a web address", loginWith("ftp://example.com")],
  ])("returns null for %s", async (_, cipher) => {
    expect(await service.getChangePasswordUrl(cipher)).toBeNull();
  });

  it("returns the first web address without contacting any server", async () => {
    const fetchSpy = jest.fn();
    global.fetch = fetchSpy;

    const url = await service.getChangePasswordUrl(
      loginWith("ftp://example.com", "https://example.com/account?user=asha", "https://other.com"),
    );

    expect(url).toBe("https://example.com/account?user=asha");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
