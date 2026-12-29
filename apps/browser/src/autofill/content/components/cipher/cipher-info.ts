import { css } from "@emotion/css";
import { html, nothing } from "lit";

import { Theme } from "@bitwarden/common/platform/enums";

import { spacing, themes, typography } from "../../../content/components/constants/styles";

import { CipherInfoIndicatorIcons } from "./cipher-indicator-icons";
import { NotificationCipherData } from "./types";

export type CipherInfoProps = { cipher: NotificationCipherData; theme: Theme };

export function CipherInfo({ cipher, theme }: CipherInfoProps) {
  const { name, login, organizationCategories } = cipher;
  const hasIndicatorIcons = organizationCategories?.length;

  return html`
    <div class=${cipherInfoStyles}>
      <span title=${name} class=${cipherInfoPrimaryTextStyles(theme)}>
        ${[
          name,
          hasIndicatorIcons
            ? CipherInfoIndicatorIcons({
                theme,
                organizationCategories,
              })
            : nothing,
        ]}
      </span>

      ${
        login?.username
          ? html`<span title=${login.username} class=${cipherInfoSecondaryTextStyles(theme)}
              >${login.username}</span
            >`
          : null
      }
    </div>
  `;
}

const cipherInfoStyles = css`
  gap: ${spacing["2"]};
  display: flex;
  align-items: baseline;
`;

const cipherInfoPrimaryTextStyles = (theme: Theme) => css`
  ${typography.body2}

  flex: 0 1 auto;
  min-width: 40%;
  max-width: max-content;
  overflow-x: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: ${themes[theme].text.main};
  font-weight: 500;
`;

const cipherInfoSecondaryTextStyles = (theme: Theme) => css`
  ${typography.helperMedium}

  flex: 1 1 0;
  overflow-x: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: ${themes[theme].text.muted};
`;
