import { css } from "@emotion/css";

import { Theme } from "@bitwarden/common/platform/enums";

import { border, spacing, themes, typography } from "../constants/styles";

/** The box around every message shown at the top right of a page. */
export const notificationContainerStyles = (theme: Theme) => css`
  position: absolute;
  right: 20px;
  box-sizing: border-box;
  box-shadow: 0 6px 20px ${themes[theme].shadow};
  border: 1px solid ${themes[theme].secondary["300"]};
  border-radius: ${border.radius.large};
  background-color: ${themes[theme].background.DEFAULT};
  width: 320px;
`;

export const notificationTextStyles = (theme: Theme) => css`
  ${typography.helperMedium}

  margin: 0;
  padding: 0 ${spacing[3]} 10px;
  color: ${themes[theme].text.main};
  word-break: break-word;
`;
