# DigiVault clients

Source code of the DigiVault browser extension, web vault and desktop app, run by Digibranders Private Limited.

This is a modified version of [bitwarden/clients](https://github.com/bitwarden/clients), taken at commit `f16227fe3714f06768fb207ef7f40ba87412cb35` and changed since December 2026: new name and look, a different default server, denser lists, folder and card views, and the login that matches the typed email shown first. Bitwarden's `bitwarden_license` folder is not included. Bitwarden, Inc. did not make this version and has not approved it. "Bitwarden" is its trademark.

- Site and help: https://digivault.digibranders.com
- Questions: hello@digibranders.com
- Security reports: see [SECURITY.md](SECURITY.md)

## Build the Chrome extension

Needs the Node version in `.nvmrc`.

```bash
npm ci
cd apps/browser
npm run build:prod:chrome
```

The result is in `apps/browser/build`. Load it at `chrome://extensions` with Developer mode on.

## Licence

GPL-3.0. See [LICENSE.txt](LICENSE.txt) and [LICENSE_GPL.txt](LICENSE_GPL.txt).
