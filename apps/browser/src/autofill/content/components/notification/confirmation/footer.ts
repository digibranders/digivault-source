import { css } from "@emotion/css";
import { html } from "lit";

import { Theme } from "@bitwarden/common/platform/enums";

import { ActionButton } from "../../buttons/action-button";
import { AdditionalTasksButtonContent } from "../../buttons/additional-tasks/button-content";
import { I18n } from "../../common-types";
import { spacing } from "../../constants/styles";

export type NotificationConfirmationFooterProps = {
  i18n: I18n;
  theme: Theme;
  handleButtonClick: (event: Event) => void;
};

export function NotificationConfirmationFooter({
  i18n,
  theme,
  handleButtonClick,
}: NotificationConfirmationFooterProps) {
  const primaryButtonText = i18n.nextSecurityTaskAction;

  return html`
    <div class=${notificationConfirmationFooterStyles}>
      ${ActionButton({
        handleClick: handleButtonClick,
        buttonText: AdditionalTasksButtonContent({ buttonText: primaryButtonText, theme }),
        fullWidth: false,
        theme,
        title: primaryButtonText,
      })}
    </div>
  `;
}

const notificationConfirmationFooterStyles = css`
  display: flex;
  padding: 0 ${spacing[3]} ${spacing[3]};
`;
