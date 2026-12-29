# Chrome Web Store listing

Paste these into the developer dashboard. The package is `clients/apps/browser/dist/digivault-chrome.zip`, the pictures are in `store/chrome/`.

## Store listing

- **Name** (from the package): DigiVault Password Manager
- **Summary** (from the package): Securely store, share, and autofill passwords and passkeys anywhere.
- **Category**: Tools
- **Language**: English
- **Icon**: `src/images/icon128.png`
- **Screenshots**: the four 1280x800 files in `store/chrome/`, in number order
- **Small promo tile**: `store/chrome/tile-440x280.png`
- **Website**: https://digivault.digibranders.com
- **Support**: https://digivault.digibranders.com/help

### Description

```text
DigiVault keeps your passwords and fills them in on the sites you use.

You need an invitation to open an account. You can install the extension without one, but you cannot log in. To ask for an invitation, write to hello@digibranders.com.

WHAT IT DOES
- Fills sign-in forms. Click the email or password field and pick a login.
- Offers to save a login when you sign in somewhere new.
- Makes a long, different password for each site.
- Stores passkeys, cards, addresses and secure notes.
- Shares logins with your team through shared folders.

WHAT WE CAN SEE
Your vault is encrypted on your device before it is sent to our server. We never receive your master password and cannot read your saved passwords. If you forget your master password, we cannot recover it.

WHO MAKES IT
DigiVault is run by Digibranders Private Limited and built from Bitwarden's open source code, under the GPL-3.0 licence. Bitwarden, Inc. did not make this version and has not approved it. The source code is at https://github.com/digibranders/digivault-source.

Help: https://digivault.digibranders.com/help
Privacy: https://digivault.digibranders.com/privacy
```

## Privacy tab

**Single purpose**

```text
DigiVault is a password manager. It stores a person's logins in an encrypted vault and fills them into sign-in forms.
```

**Permission reasons**

| Permission                                | Reason                                                                                                                                                                           |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Host access (`http://*/*`, `https://*/*`) | People have logins on any website. The extension must find the sign-in form on the page they are on, show the matching logins and fill the one they pick.                        |
| `activeTab`                               | Fills the current page when the person clicks Fill in the extension window.                                                                                                      |
| `alarms`                                  | Locks the vault after the time the person chose, clears a copied password from the clipboard and syncs the vault.                                                                |
| `clipboardRead`                           | Before clearing the clipboard, checks that it still holds the password DigiVault copied, so nothing else is erased. Also reads an SSH key when the person chooses to import one. |
| `clipboardWrite`                          | Copies a username, password or code when the person asks.                                                                                                                        |
| `contextMenus`                            | Adds fill, copy and generate actions to the right-click menu.                                                                                                                    |
| `idle`                                    | Locks the vault when the computer locks, if the person chose that. Pauses the live connection to the server while the computer is idle.                                          |
| `notifications`                           | Tells the person about a login request that needs their approval.                                                                                                                |
| `offscreen`                               | Uses the clipboard and local storage from the background, where a service worker has no page to do it.                                                                           |
| `scripting`                               | Adds the form-filling script to the pages a person opens, because sign-in forms can be on any site.                                                                              |
| `storage`                                 | Keeps settings and the encrypted copy of the vault.                                                                                                                              |
| `tabs`                                    | Reads the address of the current tab to list the logins saved for that site.                                                                                                     |
| `unlimitedStorage`                        | An encrypted vault with many items can be larger than the normal limit.                                                                                                          |
| `webNavigation`                           | Finds sign-in forms inside frames and checks which site a frame belongs to before filling it.                                                                                    |
| `webRequest`                              | Notices that a sign-in form was sent, so the extension can offer to save the login.                                                                                              |
| `nativeMessaging` (optional)              | Asked for only if the person turns on unlocking with the desktop app.                                                                                                            |
| `privacy` (optional)                      | Asked for only if the person makes DigiVault the default password manager, to turn off the browser's own offer to save passwords.                                                |

**Remote code**: No. All scripts and WebAssembly are inside the package.

**Data use**: tick these.

- Personally identifiable information (name, email address)
- Authentication information (stored logins, encrypted on the device)
- Location (only because the server logs hold IP addresses)
- Financial and payment information (only if the person saves a card, encrypted on the device)

Leave web history and website content unticked: page addresses and page content are used on the device and are not sent. The server receives only the domain names of saved logins, to fetch their icons.

Tick all three statements: not sold, not used for unrelated purposes, not used for credit decisions.

**Privacy policy**: https://digivault.digibranders.com/privacy

## Distribution

- Visibility: Public
- Regions: all
- In-app purchases: no

## Test instructions for the reviewer

Accounts are by invitation, so the reviewer needs a login. Create a test account with made-up data only and enter it in the dashboard's Test instructions tab. Never write it in this file.

```text
1. Click the DigiVault icon and log in with the username and password above. The server is already set.
2. Open https://vault.digibranders.com in a tab to see the same vault on the web.
3. Open any sign-in page that has a login saved in the test vault. Click the email field and pick the login: the form is filled.
4. Sign in to any other site with made-up details. DigiVault offers to save the login.
```

## Each new version

1. Raise `version` in `apps/browser/package.json`, `src/manifest.json` and `src/manifest.v3.json`. The store refuses a version it already has.
2. In `clients/apps/browser`: `npm run build:prod:chrome && ./scripts/compress.sh digivault-chrome.zip`.
3. Upload the zip, then update the public source copy to the same commit.
