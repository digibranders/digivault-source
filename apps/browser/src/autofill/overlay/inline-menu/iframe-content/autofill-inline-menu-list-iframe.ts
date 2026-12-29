import { AutofillOverlayPort } from "../../../enums/autofill-overlay.enum";

import { AutofillInlineMenuIframeElement } from "./autofill-inline-menu-iframe-element";

export class AutofillInlineMenuListIframe extends AutofillInlineMenuIframeElement {
  constructor(element: HTMLElement) {
    super(
      element,
      AutofillOverlayPort.List,
      {
        height: "0px",
        // The list page draws its own box. The shadow follows what is painted, and the fixed scheme
        // keeps the rest see-through: browsers paint a frame solid when its scheme differs from its page.
        filter: "drop-shadow(0px 4px 8px rgba(0, 0, 0, 0.16))",
        colorScheme: "light",
      },
      chrome.i18n.getMessage("bitwardenVault"),
    );
  }
}
