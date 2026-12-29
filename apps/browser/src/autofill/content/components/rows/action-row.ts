import { css } from "@emotion/css";
import { html } from "lit";

import { Theme, ThemeTypes } from "@bitwarden/common/platform/enums";

import {
  border,
  focusRing,
  spacing,
  themes,
  typography,
} from "../../../content/components/constants/styles";

export type ActionRowProps = {
  itemText: string;
  handleAction?: (e: Event) => void;
  theme: Theme;
};

export function ActionRow({ handleAction, itemText, theme = ThemeTypes.Light }: ActionRowProps) {
  return html`
    <button type="button" @click=${handleAction} class=${actionRowStyles(theme)} title=${itemText}>
      <span>${itemText}</span>
    </button>
  `;
}

const actionRowStyles = (theme: Theme) => css`
  ${typography.body2}

  user-select: none;
  border: 0;
  border-radius: ${border.radius.control};
  background-color: ${themes[theme].background.DEFAULT};
  cursor: pointer;
  padding: 0 ${spacing["2"]};
  width: 100%;
  height: 32px;
  text-align: left;
  color: ${themes[theme].primary["600"]};
  font-weight: 500;

  > span {
    display: block;
    width: calc(100% - 5px);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  :hover {
    background-color: ${themes[theme].primary["100"]};
  }

  ${focusRing(theme)}
`;
