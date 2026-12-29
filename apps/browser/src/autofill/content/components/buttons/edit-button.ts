import { css } from "@emotion/css";
import { html } from "lit";

import { Theme } from "@bitwarden/common/platform/enums";

import { EventSecurity } from "../../../utils/event-security";
import { border, focusRing, themes } from "../constants/styles";
import { PencilSquare } from "../icons";

export type EditButtonProps = {
  buttonAction: (e: Event) => void;
  buttonText: string;
  disabled?: boolean;
  theme: Theme;
};

export function EditButton({ buttonAction, buttonText, disabled = false, theme }: EditButtonProps) {
  return html`
    <button
      type="button"
      title=${buttonText}
      aria-label=${buttonText}
      class=${editButtonStyles({ disabled, theme })}
      @click=${(event: Event) => {
        if (EventSecurity.isEventTrusted(event) && !disabled) {
          buttonAction(event);
        }
      }}
    >
      ${PencilSquare({ disabled, theme })}
    </button>
  `;
}

const editButtonStyles = ({ disabled, theme }: { disabled?: boolean; theme: Theme }) => css`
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
  user-select: none;

  ${
    disabled
      ? "cursor: not-allowed;"
      : `
    cursor: pointer;

    :hover {
      background-color: ${themes[theme].transparent.hover};
    }

    :active {
      background-color: ${themes[theme].secondary["300"]};
    }
  `
  }

  ${focusRing(theme)}

  > svg {
    width: 16px;
    height: 16px;
  }
`;
