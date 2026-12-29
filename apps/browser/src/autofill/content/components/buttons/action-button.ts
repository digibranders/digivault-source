import { css } from "@emotion/css";
import { html, nothing, TemplateResult } from "lit";

import { Theme } from "@bitwarden/common/platform/enums";

import { EventSecurity } from "../../../utils/event-security";
import { border, focusRing, themes, typography, spacing } from "../constants/styles";
import { Spinner } from "../icons";

export type ActionButtonProps = {
  ariaLabel?: string;
  buttonText: string | TemplateResult;
  dataTestId?: string;
  disabled?: boolean;
  isLoading?: boolean;
  /** Plain text until it is pointed at, for an action that is not the main one. */
  quiet?: boolean;
  /** 24px high, for a button that sits inside a row. */
  small?: boolean;
  theme: Theme;
  handleClick: (e: Event) => void;
  fullWidth?: boolean;
  title?: string;
};

export function ActionButton({
  ariaLabel,
  buttonText,
  dataTestId,
  disabled = false,
  isLoading = false,
  quiet = false,
  small = false,
  theme,
  handleClick,
  fullWidth = true,
  title,
}: ActionButtonProps) {
  const handleButtonClick = (event: Event) => {
    if (EventSecurity.isEventTrusted(event) && !disabled && !isLoading) {
      handleClick(event);
    }
  };

  return html`
    <button
      class=${actionButtonStyles({ disabled, fullWidth, isLoading, quiet, small, theme })}
      data-testid="${dataTestId}"
      title=${title ?? buttonText}
      type="button"
      @click=${handleButtonClick}
      aria-label=${ariaLabel ?? nothing}
      aria-busy=${isLoading ? "true" : nothing}
    >
      <span>${buttonText}</span>
      ${isLoading ? Spinner({ theme, color: quiet ? themes[theme].text.main : themes[theme].text.contrast }) : nothing}
    </button>
  `;
}

const actionButtonStyles = ({
  disabled,
  fullWidth,
  isLoading,
  quiet,
  small,
  theme,
}: {
  disabled: boolean;
  fullWidth: boolean;
  isLoading: boolean;
  quiet: boolean;
  small: boolean;
  theme: Theme;
}) => css`
  ${small ? typography.helperMedium : typography.body2}

  position: relative;
  user-select: none;
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  border: 0;
  border-radius: ${border.radius.control};
  padding: 0 ${small ? spacing["2"] : "10px"};
  width: ${fullWidth ? "100%" : "auto"};
  height: ${small ? "24px" : "28px"};
  overflow: hidden;
  text-align: center;
  white-space: nowrap;
  font-weight: ${small ? 600 : 500};

  > span {
    overflow: hidden;
    text-overflow: ellipsis;
    ${isLoading ? "visibility: hidden;" : ""}
  }

  ${
    disabled
      ? `
    background-color: ${themes[theme].secondary["300"]};
    cursor: not-allowed;
    color: ${themes[theme].text.muted};
  `
      : quiet
        ? `
    background-color: transparent;
    cursor: pointer;
    color: ${themes[theme].text.main};

    :hover {
      background-color: ${themes[theme].transparent.hover};
    }
  `
        : `
    background-color: ${themes[theme].primary["600"]};
    cursor: ${isLoading ? "progress" : "pointer"};
    color: ${themes[theme].text.contrast};

    :hover {
      background-color: ${themes[theme].primary["700"]};
    }
  `
  }

  ${
    disabled || isLoading
      ? ""
      : `
    :active {
      transform: scale(0.96);
    }
  `
  }

  ${focusRing(theme)}

  > svg {
    position: absolute;
    width: ${small ? "12px" : "16px"};
    height: ${small ? "12px" : "16px"};
  }
`;
