import { css } from "@emotion/css";
import { html, svg } from "lit";

import { Theme } from "@bitwarden/common/platform/enums";

import { themes } from "../constants/styles";

const tileColor = "#FF5542";
const letterColor = "#1D1D1C";
const letterPath =
  "M9.5 7h6c5.2 0 9 3.9 9 9s-3.8 9-9 9h-6V7Zm6.6 5.1a2.4 2.4 0 0 0-1.2 4.48v3.62h2.4v-3.62a2.4 2.4 0 0 0-1.2-4.48Z";

/** The DigiVault mark: a coral tile, or an outlined grey one while the vault is locked. */
export function BrandIconContainer({ locked = false, theme }: { locked?: boolean; theme: Theme }) {
  const { background, text } = themes[theme];

  return html`<div class=${brandIconContainerStyles}>
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      ${
        locked
          ? svg`<rect x="1.5" y="1.5" width="29" height="29" rx="8" fill=${background.DEFAULT} stroke=${text.muted} stroke-width="3" />`
          : svg`<rect width="32" height="32" rx="9" fill=${tileColor} />`
      }
      <path fill=${locked ? text.muted : letterColor} fill-rule="evenodd" d=${letterPath} />
    </svg>
  </div>`;
}

const brandIconContainerStyles = css`
  display: flex;
  flex: none;
  width: 16px;
  height: 16px;

  > svg {
    width: 100%;
    height: 100%;
  }
`;
