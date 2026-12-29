import { html, nothing } from "lit";

import { ThemeTypes } from "@bitwarden/common/platform/enums";

import {
  NotificationBarIframeInitData,
  NotificationTypes,
  NotificationType,
} from "../../../notification/abstractions/notification-bar";
import { NotificationCipherData } from "../cipher/types";
import { CollectionView, FolderView, I18n, OrgView } from "../common-types";

import { NotificationBody } from "./body";
import { notificationContainerStyles } from "./container-styles";
import { NotificationFooter } from "./footer";
import { NotificationHeader } from "./header";

export type NotificationContainerProps = NotificationBarIframeInitData & {
  handleCloseNotification: (e: Event) => void;
  handleSaveAction: (e: Event) => void;
  handleEditOrUpdateAction: (e: Event) => void;
} & {
  ciphers?: NotificationCipherData[];
  collections?: CollectionView[];
  folders?: FolderView[];
  headerMessage?: string;
  i18n: I18n;
  isLoading?: boolean;
  organizations?: OrgView[];
  personalVaultIsAllowed?: boolean;
  notificationTestId: string;
  type: NotificationType; // @TODO typing override for generic `NotificationBarIframeInitData.type`
};

export function NotificationContainer({
  handleCloseNotification,
  handleEditOrUpdateAction,
  handleSaveAction,
  ciphers,
  collections,
  folders,
  headerMessage,
  i18n,
  isLoading,
  organizations,
  personalVaultIsAllowed = true,
  notificationTestId,
  theme = ThemeTypes.Light,
  type,
}: NotificationContainerProps) {
  const locked = type === NotificationTypes.Unlock;

  return html`
    <div data-testid="${notificationTestId}" class=${notificationContainerStyles(theme)}>
      ${NotificationHeader({
        action: locked
          ? { buttonText: i18n.notificationUnlock, handleClick: handleSaveAction, isLoading }
          : undefined,
        handleCloseNotification,
        i18n,
        message: headerMessage,
        status: locked ? "locked" : undefined,
        theme,
      })}
      ${
        locked
          ? nothing
          : NotificationBody({
              handleEditOrUpdateAction,
              ciphers,
              notificationType: type,
              theme,
              i18n,
            })
      }
      ${
        type === NotificationTypes.Add
          ? NotificationFooter({
              handleSaveAction,
              collections,
              folders,
              i18n,
              isLoading,
              organizations,
              personalVaultIsAllowed,
              theme,
            })
          : nothing
      }
    </div>
  `;
}
