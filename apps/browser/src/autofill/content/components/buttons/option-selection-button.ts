import { css } from "@emotion/css";
import { html, nothing } from "lit";

import { Theme } from "@bitwarden/common/platform/enums";

import { IconProps, Option } from "../common-types";
import { border, focusRing, spacing, themes, typography } from "../constants/styles";
import { AngleUp, AngleDown } from "../icons";

export type OptionSelectionButtonProps = {
  disabled: boolean;
  icon?: Option["icon"];
  id: string;
  text?: string;
  theme: Theme;
  toggledOn: boolean;
  handleButtonClick: (e: Event) => void;
};

export function OptionSelectionButton({
  disabled,
  icon,
  id,
  text,
  theme,
  toggledOn,
  handleButtonClick,
}: OptionSelectionButtonProps) {
  const selectedOptionIconProps: IconProps = { color: themes[theme].text.muted, theme };

  const buttonIcon = icon?.(selectedOptionIconProps);

  return html`
    <button
      class=${selectionButtonStyles({ disabled, toggledOn, theme })}
      data-testid="${id}-option-selection"
      title=${text}
      type="button"
      aria-haspopup="menu"
      aria-expanded=${toggledOn}
      aria-controls="option-menu"
      @click=${handleButtonClick}
    >
      ${buttonIcon ?? nothing}
      ${text ? html`<span class=${dropdownButtonTextStyles}>${text}</span>` : nothing}
      ${
        toggledOn
          ? AngleUp({ color: themes[theme].text.muted, theme })
          : AngleDown({ color: themes[theme].text.muted, theme })
      }
    </button>
  `;
}

const iconSize = "16px";

const selectionButtonStyles = ({
  disabled,
  toggledOn,
  theme,
}: {
  disabled: boolean;
  toggledOn: boolean;
  theme: Theme;
}) => css`
  ${typography.body2}

  gap: ${spacing["1.5"]};
  user-select: none;
  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  border: 1px solid ${disabled ? "transparent" : themes[theme].secondary["500"]};
  border-radius: ${border.radius.control};
  padding: 0 ${spacing["2"]};
  height: 28px;
  overflow: hidden;
  font-weight: 500;

  ${
    disabled
      ? `
      background-color: ${themes[theme].secondary["300"]};
      cursor: not-allowed;
      color: ${themes[theme].text.muted};
    `
      : `
      background-color: ${
        toggledOn ? themes[theme].primary["100"] : themes[theme].background.DEFAULT
      };
      cursor: pointer;
      color: ${themes[theme].text.main};

      :hover {
        background-color: ${themes[theme].primary["100"]};
      }
    `
  }

  ${focusRing(theme)}

  > svg {
    flex: none;
    width: ${iconSize};
    height: ${iconSize};
  }

  > svg:last-child {
    width: 10px;
  }
`;

const dropdownButtonTextStyles = css`
  flex: 1 1 auto;
  overflow-x: hidden;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
`;
