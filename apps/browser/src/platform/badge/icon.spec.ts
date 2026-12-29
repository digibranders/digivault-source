import { existsSync } from "fs";
import { join } from "path";

import { BadgeIcon } from "./icon";

describe("BadgeIcon", () => {
  it("shows the lock when logged out, the same as when locked", () => {
    expect(BadgeIcon.LoggedOut).toEqual(BadgeIcon.Locked);
  });

  it.each(Object.values(BadgeIcon).flatMap((paths) => Object.values(paths)))(
    "has an image file for %s",
    (path) => {
      expect(existsSync(join(__dirname, "../..", path))).toBe(true);
    },
  );
});
