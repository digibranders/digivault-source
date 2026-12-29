import { nothing } from "lit";

import { ThemeTypes } from "@bitwarden/common/platform/enums";

import { mockI18n } from "../../lit-stories/mock-data";

import { AtRiskNotification } from "./container";
import { AtRiskNotificationFooter } from "./footer";

// FIXME: These tests should be rewritten to render to the DOM once the test configuration
// is updated to process Lit's ESM module definitions.
jest.mock("lit", () => ({
  html: jest.fn((_strings: TemplateStringsArray, ...values: any[]) => values),
  nothing: Symbol("nothing"),
}));
jest.mock("@emotion/css", () => ({ css: jest.fn(() => "") }));
jest.mock("../header", () => ({ NotificationHeader: jest.fn() }));
jest.mock("../container-styles", () => ({
  notificationContainerStyles: jest.fn(),
  notificationTextStyles: jest.fn(),
}));
jest.mock("./footer", () => ({ AtRiskNotificationFooter: jest.fn() }));

describe("AtRiskNotification", () => {
  const baseProps = {
    handleCloseNotification: jest.fn(),
    i18n: mockI18n,
    notificationTestId: "at-risk-notification-bar",
    theme: ThemeTypes.Light,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("i18n message selection", () => {
    it("uses atRiskChangePrompt when hasPasswordChangeUri is true", () => {
      AtRiskNotification({
        ...baseProps,
        params: {
          organizationName: "Acme Co.",
          hasPasswordChangeUri: true,
        },
      });

      expect(chrome.i18n.getMessage).toHaveBeenCalledWith("atRiskChangePrompt", "Acme Co.");
    });

    it("uses atRiskNavigatePrompt when hasPasswordChangeUri is false", () => {
      AtRiskNotification({
        ...baseProps,
        params: {
          organizationName: "Acme Co.",
          hasPasswordChangeUri: false,
        },
      });

      expect(chrome.i18n.getMessage).toHaveBeenCalledWith("atRiskNavigatePromptV2", "Acme Co.");
    });
  });

  describe("body rendering", () => {
    it("shows the risk message", () => {
      (chrome.i18n.getMessage as jest.Mock).mockReturnValueOnce("mocked-risk-message");

      const values = AtRiskNotification({
        ...baseProps,
        params: { organizationName: "Acme Co.", hasPasswordChangeUri: false },
      });

      expect(values).toContain("mocked-risk-message");
    });
  });

  describe("footer rendering", () => {
    // Template slot layout (positions in the html mock's values array):
    // [0] notificationTestId, [1] containerStyles, [2] NotificationHeader,
    // [3] text styles, [4] risk message, [5] footer conditional (AtRiskNotificationFooter | nothing)
    const FOOTER_SLOT = 5;

    it("renders the footer when handleChangePasswordClick is provided", () => {
      const footerResult = Symbol("footer");
      (AtRiskNotificationFooter as jest.Mock).mockReturnValueOnce(footerResult);
      const handleChangePasswordClick = jest.fn();

      const values = AtRiskNotification({
        ...baseProps,
        handleChangePasswordClick,
        params: {
          organizationName: "Acme Co.",
          hasPasswordChangeUri: true,
        },
      }) as unknown as any[];

      expect(AtRiskNotificationFooter).toHaveBeenCalledWith(
        expect.objectContaining({
          handleChangePasswordClick,
        }),
      );
      expect(values[FOOTER_SLOT]).toBe(footerResult);
    });

    it("renders nothing in the footer slot when handleChangePasswordClick is not provided", () => {
      const values = AtRiskNotification({
        ...baseProps,
        params: { organizationName: "Acme Co.", hasPasswordChangeUri: true },
      }) as unknown as any[];

      expect(AtRiskNotificationFooter).not.toHaveBeenCalled();
      expect(values[FOOTER_SLOT]).toBe(nothing);
    });

    it("renders the footer when handleChangePasswordClick is provided even if hasPasswordChangeUri is false", () => {
      const footerResult = Symbol("footer");
      (AtRiskNotificationFooter as jest.Mock).mockReturnValueOnce(footerResult);
      const handleChangePasswordClick = jest.fn();

      const values = AtRiskNotification({
        ...baseProps,
        handleChangePasswordClick,
        params: {
          organizationName: "Acme Co.",
          hasPasswordChangeUri: false,
        },
      }) as unknown as any[];

      expect(AtRiskNotificationFooter).toHaveBeenCalledWith(
        expect.objectContaining({
          handleChangePasswordClick,
        }),
      );
      expect(values[FOOTER_SLOT]).toBe(footerResult);
    });
  });
});
