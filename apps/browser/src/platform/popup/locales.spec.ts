import * as fs from "fs";
import * as path from "path";

type Messages = Record<string, { message: string }>;

const localesDir = path.join(__dirname, "../../_locales");
const read = (locale: string): Messages =>
  JSON.parse(
    fs.readFileSync(path.join(localesDir, locale, "messages.json"), "utf8").replace(/^\uFEFF/, ""),
  );

// The one place that credits Bitwarden's open source code.
const ATTRIBUTION_KEY = "aboutDigiVaultDesc";

// Bitwarden's name, common misspellings of it, and how translators wrote it in other scripts.
const OLD_NAME =
  /bitwa|warden|б[иу][тувор]{1,4}ден|битвард|ب[يی]ت\u200c?وارد|বিটও|बिटव|ಬಿಟ್\u200c?ವ|ബിറ്റ്\u200c?വ|බිට්ව|பிட்வ|ビットウォ|비트워든/i;

describe("extension translations", () => {
  const english = read("en");

  it.each(fs.readdirSync(localesDir))("%s uses English keys and only names DigiVault", (locale) => {
    const messages = read(locale);

    expect(Object.keys(messages).filter((key) => !(key in english))).toEqual([]);
    expect(
      Object.keys(messages).filter(
        (key) => key !== ATTRIBUTION_KEY && OLD_NAME.test(messages[key].message.normalize("NFC")),
      ),
    ).toEqual([]);
  });
});
