import createEmotion from "@emotion/css/create-instance";
import { html, nothing } from "lit";

import { Theme, ThemeTypes } from "@bitwarden/common/platform/enums";

import { ActionButton, ActionButtonProps } from "../buttons/action-button";
import { CloseButton } from "../buttons/close-button";
import { I18n } from "../common-types";
import { spacing, themes, typography } from "../constants/styles";
import { BrandIconContainer, CheckCircle, ExclamationTriangle } from "../icons";

export const componentClassPrefix = "notification-header";

const { css } = createEmotion({
  key: componentClassPrefix,
});

export type NotificationHeaderProps = {
  /** The one thing to do about the message, when it needs no more than its title. */
  action?: Pick<
    ActionButtonProps,
    "ariaLabel" | "buttonText" | "handleClick" | "isLoading" | "quiet"
  >;
  i18n: I18n;
  message?: string;
  status?: "locked" | "success" | "failure";
  theme: Theme;
  handleCloseNotification: (e: Event) => void;
};

export function NotificationHeader({
  action,
  i18n,
  message,
  status,
  theme = ThemeTypes.Light,
  handleCloseNotification,
}: NotificationHeaderProps) {
  return html`
    <div class=${notificationHeaderStyles(theme)}>
      ${NotificationHeaderIcon({ status, theme })}
      <span title=${message ?? nothing} role=${status === "failure" ? "alert" : "status"}>
        ${message ?? nothing}
      </span>
      ${action ? ActionButton({ ...action, fullWidth: false, small: true, theme }) : nothing}
      ${CloseButton({ handleCloseNotification, i18n, theme })}
    </div>
  `;
}

function NotificationHeaderIcon({
  status,
  theme,
}: Pick<NotificationHeaderProps, "status" | "theme">) {
  switch (status) {
    case "success":
      return CheckCircle({ color: themes[theme].success["600"], theme });
    case "failure":
      return ExclamationTriangle({ color: themes[theme].danger["600"], theme });
    default:
      return BrandIconContainer({ locked: status === "locked", theme });
  }
}

const notificationHeaderStyles = (theme: Theme) => css`
  ${typography.body2}

  gap: ${spacing[2]};
  display: flex;
  align-items: center;
  padding: 0 ${spacing["1.5"]} 0 ${spacing[3]};
  height: 36px;
  color: ${themes[theme].text.main};

  > svg {
    flex: none;
    width: 16px;
    height: 16px;
  }

  > span {
    flex: 1 1 auto;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
  }
`;
