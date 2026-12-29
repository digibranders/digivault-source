import { css } from "@emotion/css";
import { html, nothing } from "lit";

import { Theme } from "@bitwarden/common/platform/enums";

import { ActionButton } from "../../../content/components/buttons/action-button";
import { spacing } from "../../../content/components/constants/styles";
import { Option } from "../common-types";
import { optionSelectionTagName } from "../option-selection/option-selection";

export type ButtonRowProps = {
  theme: Theme;
  primaryButton: {
    text: string;
    isLoading?: boolean;
    handlePrimaryButtonClick: (args: any) => void;
  };
  selectButtons?: {
    id: string;
    label?: string;
    options: Option[];
    handleSelectionUpdate?: (args: any) => void;
    selectedSignal?: { set: (value: any) => void };
  }[];
};

export function ButtonRow({ theme, primaryButton, selectButtons }: ButtonRowProps) {
  return html`
    <div class=${buttonRowStyles}>
      <div class=${optionSelectionsStyles}>
        ${selectButtons?.map(
          ({ id, label, options, handleSelectionUpdate, selectedSignal }) =>
            html`
              <option-selection
                key=${id}
                theme=${theme}
                .id=${id}
                .label=${label}
                .options=${options}
                .handleSelectionUpdate=${handleSelectionUpdate}
                .selectedSignal=${selectedSignal}
              ></option-selection>
            ` || nothing,
        )}
      </div>
      ${ActionButton({
        handleClick: primaryButton.handlePrimaryButtonClick,
        buttonText: primaryButton.text,
        isLoading: primaryButton.isLoading,
        fullWidth: false,
        theme,
      })}
    </div>
  `;
}

const buttonRowStyles = css`
  gap: ${spacing[2]};
  display: flex;
  align-items: center;
  justify-content: flex-end;
  width: 100%;
  white-space: nowrap;
`;

const optionSelectionsStyles = css`
  gap: ${spacing["2"]};
  display: flex;
  flex: 1 1 auto;
  min-width: 0;

  > ${optionSelectionTagName} {
    flex: 1 1 0;
    min-width: 0;
  }
`;
