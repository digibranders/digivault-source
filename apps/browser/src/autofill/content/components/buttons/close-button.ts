import { css } from "@emotion/css";
import { html } from "lit";

import { Theme } from "@bitwarden/common/platform/enums";

import { I18n } from "../common-types";
import { border, focusRing, themes } from "../constants/styles";
import { Close as CloseIcon } from "../icons";

export type CloseButtonProps = {
  i18n: I18n;
  handleCloseNotification: (e: Event) => void;
  theme: Theme;
};

export function CloseButton({ handleCloseNotification, i18n, theme }: CloseButtonProps) {
  return html`
    <button
      type="button"
      title=${i18n.close}
      aria-label=${i18n.close}
      class=${closeButtonStyles(theme)}
      @click=${handleCloseNotification}
    >
      ${CloseIcon({ theme })}
    </button>
  `;
}

const closeButtonStyles = (theme: Theme) => css`
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: ${border.radius.control};
  background-color: transparent;
  padding: 0;
  width: 24px;
  height: 24px;
  cursor: pointer;

  :hover {
    background-color: ${themes[theme].transparent.hover};
  }

  :active {
    background-color: ${themes[theme].secondary["300"]};
  }

  ${focusRing(theme)}

  > svg {
    width: 12px;
    height: 12px;
  }
`;
