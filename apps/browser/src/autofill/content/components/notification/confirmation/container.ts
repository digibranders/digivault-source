import { html, nothing } from "lit";

import { ThemeTypes } from "@bitwarden/common/platform/enums";

import {
  NotificationBarIframeInitData,
  NotificationTaskInfo,
  NotificationType,
} from "../../../../notification/abstractions/notification-bar";
import { I18n } from "../../common-types";
import { notificationContainerStyles, notificationTextStyles } from "../container-styles";
import { NotificationHeader } from "../header";

import { NotificationConfirmationFooter } from "./footer";

export type NotificationConfirmationContainerProps = NotificationBarIframeInitData & {
  handleCloseNotification: (e: Event) => void;
  handleOpenVault: (e: Event) => void;
  handleOpenTasks: (e: Event) => void;
  /** Sends the failed save again. Without it, a failure offers no action. */
  handleRetry?: (e: Event) => void;
} & {
  error?: string;
  headerMessage?: string;
  i18n: I18n;
  isLoading?: boolean;
  itemName: string;
  notificationTestId: string;
  task?: NotificationTaskInfo;
  type: NotificationType;
};

export function NotificationConfirmationContainer({
  error,
  handleCloseNotification,
  handleOpenVault,
  handleOpenTasks,
  handleRetry,
  headerMessage,
  i18n,
  isLoading,
  itemName,
  notificationTestId,
  task,
  theme = ThemeTypes.Light,
}: NotificationConfirmationContainerProps) {
  const remainingTasksCount = error ? 0 : (task?.remainingTasksCount ?? 0);
  const details = error ? i18n.saveFailureDetails : getTaskMessage(task);

  return html`
    <div data-testid="${notificationTestId}" class=${notificationContainerStyles(theme)}>
      ${NotificationHeader({
        action: error
          ? handleRetry && { buttonText: i18n.tryAgain, handleClick: handleRetry, isLoading }
          : {
              ariaLabel: chrome.i18n.getMessage("notificationViewAria", [itemName]),
              buttonText: i18n.view,
              handleClick: handleOpenVault,
              quiet: true,
            },
        handleCloseNotification,
        i18n,
        message: headerMessage,
        status: error ? "failure" : "success",
        theme,
      })}
      ${details ? html`<p class=${notificationTextStyles(theme)}>${details}</p>` : nothing}
      ${
        remainingTasksCount
          ? NotificationConfirmationFooter({
              i18n,
              theme,
              handleButtonClick: handleOpenTasks,
            })
          : nothing
      }
    </div>
  `;
}

/** Tells a member that they changed a password their organization had asked them to change. */
function getTaskMessage(task?: NotificationTaskInfo) {
  if (!task?.orgName) {
    return undefined;
  }

  return task.remainingTasksCount
    ? chrome.i18n.getMessage("loginUpdateTaskSuccessAdditional", [
        task.orgName,
        `${task.remainingTasksCount}`,
      ])
    : chrome.i18n.getMessage("loginUpdateTaskSuccess", [task.orgName]);
}
