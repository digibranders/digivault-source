import { css } from "@emotion/css";
import { html } from "lit";

import { Theme } from "@bitwarden/common/platform/enums";

import { OrgView, FolderView, I18n, CollectionView } from "../common-types";
import { spacing } from "../constants/styles";

import { NotificationButtonRow } from "./button-row";

export type NotificationFooterProps = {
  collections?: CollectionView[];
  folders?: FolderView[];
  i18n: I18n;
  isLoading?: boolean;
  organizations?: OrgView[];
  personalVaultIsAllowed: boolean;
  theme: Theme;
  handleSaveAction: (e: Event) => void;
};

export function NotificationFooter({
  collections,
  folders,
  i18n,
  isLoading,
  organizations,
  personalVaultIsAllowed,
  theme,
  handleSaveAction,
}: NotificationFooterProps) {
  return html`
    <div class=${notificationFooterStyles}>
      ${NotificationButtonRow({
        collections,
        folders,
        organizations,
        i18n,
        primaryButton: {
          handlePrimaryButtonClick: handleSaveAction,
          isLoading,
          text: i18n.saveAction,
        },
        personalVaultIsAllowed,
        theme,
      })}
    </div>
  `;
}

const notificationFooterStyles = css`
  display: flex;
  padding: ${spacing[2]} ${spacing[3]} ${spacing[3]};
`;
