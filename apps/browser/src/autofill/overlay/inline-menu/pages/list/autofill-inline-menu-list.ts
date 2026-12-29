import "@webcomponents/custom-elements";
import "lit/polyfill-support.js";

import { nothing, render, TemplateResult } from "lit";
import { FocusableElement } from "tabbable";

import { AuthenticationStatus } from "@bitwarden/common/auth/enums/authentication-status";
import { EVENTS, UPDATE_PASSKEYS_HEADINGS_ON_SCROLL } from "@bitwarden/common/autofill/constants";
import { Theme, ThemeTypes } from "@bitwarden/common/platform/enums";
import { CipherType } from "@bitwarden/common/vault/enums";

import { InlineMenuCipherData } from "../../../../background/abstractions/overlay.background";
import { ActionButton } from "../../../../content/components/buttons/action-button";
import { Lock, Plus } from "../../../../content/components/icons";
import {
  InlineMenuCipherList,
  InlineMenuCipherListNewItem,
  InlineMenuContainer,
  InlineMenuPrompt,
  InlineMenuPasswordGenerator,
} from "../../../../content/components/inline-menu";
import { InlineMenuFillType } from "../../../../enums/autofill-overlay.enum";
import { buildSvgDomElement, specialCharacterToKeyMap, throttle } from "../../../../utils";
import { EventSecurity } from "../../../../utils/event-security";
import { resolveTheme } from "../../../../utils/resolve-theme";
import {
  creditCardIcon,
  globeIcon,
  idCardIcon,
  lockIcon,
  passkeyIcon,
  plusIcon,
  keyIcon,
  optionsIcon,
  refreshIcon,
  spinnerIcon,
} from "../../../../utils/svg-icons";
import {
  AutofillInlineMenuListWindowMessageHandlers,
  InitAutofillInlineMenuListMessage,
  UpdateAutofillInlineMenuGeneratedPasswordMessage,
  UpdateAutofillInlineMenuListCiphersParams,
} from "../../abstractions/autofill-inline-menu-list";
import { AutofillInlineMenuPageElement } from "../shared/autofill-inline-menu-page-element";

export class AutofillInlineMenuList extends AutofillInlineMenuPageElement {
  /** Non-null asserted. Set in initAutofillInlineMenuList before any read. */
  private inlineMenuListContainer!: HTMLDivElement;
  /** Non-null asserted. Set in initAutofillInlineMenuList before any read. */
  private passwordGeneratorContainer!: HTMLDivElement;
  private resizeObserver: ResizeObserver;
  private eventHandlersMemo: { [key: string]: EventListener } = {};
  private ciphers: InlineMenuCipherData[] = [];
  /** Non-null asserted. Set in buildInlineMenuList before any read. */
  private ciphersList!: HTMLUListElement;
  private cipherListScrollIsDebounced = false;
  private cipherListScrollDebounceTimeout: number | ReturnType<typeof setTimeout> = 0;
  private currentCipherIndex = 0;
  /** Non-null asserted. Set in initAutofillInlineMenuList from message. */
  private inlineMenuFillType!: InlineMenuFillType;
  private showInlineMenuAccountCreation = false;
  private showPasskeysLabels = false;
  private inlineMenuFilterIsActive = false;
  /** Conditionally set in buildNewItemButton, cleared on container reset. */
  private newItemButtonElement?: HTMLButtonElement;
  /** Set while the list is filtered; arrow-key navigation moves here at the list edges. */
  private showAllItemsButtonElement?: HTMLButtonElement;
  private openVaultButtonElement?: HTMLButtonElement;
  /** The open 3-dot menu, and the button that opened it. */
  private cipherMenu?: { element: HTMLDivElement; button: HTMLButtonElement };
  private previewedCipherId?: string;
  /** Conditionally set in buildPasskeysHeadingElements, may be undefined when no passkeys. */
  private passkeysHeadingElement?: HTMLLIElement;
  /** Conditionally set in buildPasskeysHeadingElements, may be undefined when no login heading. */
  private loginHeadingElement?: HTMLLIElement;
  /** Conditionally set in buildInlineMenuListActionsItem when showPasskeysLabels and passkey cipher. */
  private lastPasskeysListItem?: HTMLLIElement;
  private passkeysHeadingHeight = 0;
  private lastPasskeysListItemHeight = 0;
  private ciphersListHeight = 0;
  private isPasskeyAuthInProgress = false;
  private authStatus: AuthenticationStatus = AuthenticationStatus.Locked;
  private isInitialized = false;
  private useLitComponents = false;
  private theme: Theme = ThemeTypes.Light;
  private litHost?: HTMLDivElement;
  private litCipherListScrollElement?: HTMLElement;
  private readonly showCiphersPerPage = 24;
  private readonly headingBorderClass = "inline-menu-list-heading--bordered";
  private readonly inlineMenuListWindowMessageHandlers: AutofillInlineMenuListWindowMessageHandlers =
    {
      initAutofillInlineMenuList: ({ message }) => this.initAutofillInlineMenuList(message),
      checkAutofillInlineMenuListFocused: () => this.checkInlineMenuListFocused(),
      updateAutofillInlineMenuListCiphers: ({ message }) => this.updateListItems(message),
      updateAutofillInlineMenuGeneratedPassword: ({ message }) =>
        this.handleUpdateAutofillInlineMenuGeneratedPassword(message),
      showSaveLoginInlineMenuList: () => this.handleShowSaveLoginInlineMenuList(),
      focusAutofillInlineMenuList: () => this.focusInlineMenuList(),
      updateAutofillInlineMenuListMaxHeight: ({ message }) =>
        this.inlineMenuListContainer?.style.setProperty("max-height", `${message.maxHeight}px`),
    };

  constructor() {
    super();

    this.resizeObserver = new ResizeObserver(this.handleResizeObserver);
    this.setupInlineMenuListGlobalListeners();
  }

  /**
   * Initializes the inline menu list and updates the list items with the passed ciphers.
   * If the auth status is not `Unlocked`, the locked inline menu is built.
   *
   * @param message - The message containing the data to initialize the inline menu list.
   */
  private async initAutofillInlineMenuList(message: InitAutofillInlineMenuListMessage) {
    const {
      translations,
      styleSheetUrl,
      theme,
      authStatus,
      ciphers = [],
      portKey,
      inlineMenuFillType = CipherType.Login,
      showInlineMenuAccountCreation = false,
      showPasskeysLabels = false,
      inlineMenuFilterIsActive = false,
      generatedPassword,
      showSaveLoginMenu,
      showAnimations = true,
      useLitComponents = false,
    } = message;
    const linkElement = await this.initAutofillInlineMenuPage(
      "list",
      styleSheetUrl,
      translations,
      portKey,
    );

    this.authStatus = authStatus;
    this.inlineMenuFillType = inlineMenuFillType;
    this.showPasskeysLabels = showPasskeysLabels;
    this.useLitComponents = useLitComponents;
    if (useLitComponents) {
      this.theme = resolveTheme(theme);
    }

    const themeClass = `theme_${theme}`;
    globalThis.document.documentElement.classList.add(themeClass);

    this.inlineMenuListContainer = globalThis.document.createElement("div");
    this.inlineMenuListContainer.classList.add("inline-menu-list-container", themeClass);
    if (!showAnimations) {
      this.inlineMenuListContainer.classList.add("no-animations");
    }
    this.resizeObserver.observe(this.inlineMenuListContainer);

    this.shadowDom.append(linkElement, this.inlineMenuListContainer);
    this.isInitialized = true;

    if (authStatus !== AuthenticationStatus.Unlocked) {
      this.buildLockedInlineMenu();
      return;
    }

    if (showSaveLoginMenu) {
      this.buildSaveLoginInlineMenu();
      return;
    }

    if (generatedPassword) {
      this.buildPasswordGenerator(generatedPassword);
      return;
    }

    this.updateListItems({
      ciphers,
      showInlineMenuAccountCreation,
      inlineMenuFilterIsActive,
    });
  }

  /**
   * Builds the locked inline menu, which is displayed when the user is not authenticated.
   * Facilitates the ability to unlock the extension from the inline menu.
   */
  private buildLockedInlineMenu() {
    if (this.useLitComponents) {
      this.renderLit(
        InlineMenuPrompt({
          message: this.getTranslation("unlockYourAccountToViewAutofillSuggestions"),
          actionText: this.getTranslation("unlockAccount"),
          i18n: { actionAria: this.getTranslation("unlockAccountAria") },
          theme: this.theme,
          icon: Lock,
          handleAction: (event) => this.handleUnlockButtonClick(event as MouseEvent),
          dataTestId: "inline-menu-locked-state",
          actionDataTestId: "inline-menu-unlock-button",
        }),
      );
      return;
    }

    const unlockButtonElement = this.buildPromptButton(
      this.getTranslation("unlockYourAccountToViewAutofillSuggestions"),
      this.getTranslation("unlockAccountAria"),
      lockIcon,
      this.handleUnlockButtonClick as EventListener,
    );
    unlockButtonElement.id = "unlock-button";
    this.inlineMenuListContainer.append(unlockButtonElement);
  }

  /**
   * Builds a dropdown that is a single line with a single action.
   */
  private buildPromptButton(
    text: string,
    ariaLabel: string,
    icon: string,
    handleClick: EventListener,
  ) {
    const button = globalThis.document.createElement("button");
    button.type = "button";
    button.tabIndex = -1;
    button.classList.add("inline-menu-list-prompt", "inline-menu-list-action");
    button.textContent = text;
    button.setAttribute("aria-label", ariaLabel);
    button.prepend(buildSvgDomElement(icon));
    button.addEventListener(EVENTS.CLICK, handleClick);

    return button;
  }

  /**
   * Builds the inline menu list as a prompt that asks the user if they'd like to save the login data.
   */
  private buildSaveLoginInlineMenu() {
    this.showInlineMenuAccountCreation = true;

    if (this.useLitComponents) {
      this.renderLit(
        InlineMenuPrompt({
          actionText: this.getTranslation("saveToBitwarden"),
          i18n: {
            actionAria: `${this.getTranslation("saveToBitwarden")}, ${this.getTranslation("opensInANewWindow")}`,
          },
          theme: this.theme,
          handleAction: (event) => this.handleNewLoginVaultItemAction(event as MouseEvent),
          handleKeyUp: this.handleSaveLoginInlineMenuKeyUp,
          dataTestId: "inline-menu-save-login",
          actionDataTestId: "inline-menu-save-login-button",
        }),
      );
      return;
    }

    const saveLoginText = this.getTranslation("saveToBitwarden");
    const saveLoginButton = this.buildPromptButton(
      saveLoginText,
      `${saveLoginText}, ${this.getTranslation("opensInANewWindow")}`,
      plusIcon,
      this.handleNewLoginVaultItemAction as EventListener,
    );
    saveLoginButton.classList.add("save-login");
    saveLoginButton.addEventListener(EVENTS.KEYUP, this.handleSaveLoginInlineMenuKeyUp);
    this.inlineMenuListContainer.append(saveLoginButton);
  }

  private renderLit(template: TemplateResult) {
    if (!this.litHost) {
      this.litHost = globalThis.document.createElement("div");
    }
    if (!this.inlineMenuListContainer.contains(this.litHost)) {
      this.inlineMenuListContainer.appendChild(this.litHost);
    }
    render(template, this.litHost);
    this.syncEmotionStylesIntoShadowDom();
  }

  private syncEmotionStylesIntoShadowDom() {
    this.shadowDom
      .querySelectorAll("style[data-lit-inline-menu-emotion]")
      .forEach((styleEl) => styleEl.remove());

    globalThis.document.head.querySelectorAll("style[data-emotion]").forEach((styleEl) => {
      const source = styleEl as HTMLStyleElement;
      const clone = source.cloneNode(true) as HTMLStyleElement;
      if (!clone.textContent) {
        clone.textContent = Array.from(source.sheet?.cssRules ?? [])
          .map((rule) => rule.cssText)
          .join("");
      }
      clone.setAttribute("data-lit-inline-menu-emotion", "true");
      this.shadowDom.append(clone);
    });
  }

  private handleSaveLoginInlineMenuKeyUp = (event: KeyboardEvent) => {
    const listenedForKeys = new Set(["ArrowDown"]);
    if (
      /**
       * Reject synthetic events (not originating from the user agent)
       */
      !EventSecurity.isEventTrusted(event) ||
      !listenedForKeys.has(event.code) ||
      !(event.target instanceof Element)
    ) {
      return;
    }

    event.preventDefault();

    if (event.code === "ArrowDown") {
      (event.target as FocusableElement).focus();
      return;
    }
  };

  /**
   * Handles the show save login inline menu list message that is triggered from the background script.
   */
  private handleShowSaveLoginInlineMenuList() {
    if (this.authStatus === AuthenticationStatus.Unlocked) {
      this.resetInlineMenuContainer();
      this.buildSaveLoginInlineMenu();
    }
  }

  /**
   * Handles the click event for the unlock button.
   * Sends a message to the parent window to unlock the vault.
   */
  private handleUnlockButtonClick = (event: MouseEvent) => {
    /**
     * Reject synthetic events (not originating from the user agent)
     */
    if (!EventSecurity.isEventTrusted(event)) {
      return;
    }

    this.postMessageToParent({ command: "unlockVault" });
  };

  /**
   * Builds the password generator within the inline menu.
   *
   * @param generatedPassword - The generated password to display.
   */
  private buildPasswordGenerator(generatedPassword: string) {
    if (this.useLitComponents) {
      this.renderLitPasswordGenerator(generatedPassword);
      return;
    }

    this.passwordGeneratorContainer = globalThis.document.createElement("div");
    this.passwordGeneratorContainer.classList.add("password-generator-container");

    const passwordGeneratorActions = globalThis.document.createElement("div");
    passwordGeneratorActions.classList.add("password-generator-actions");

    const fillGeneratedPasswordButton = globalThis.document.createElement("button");
    fillGeneratedPasswordButton.tabIndex = -1;
    fillGeneratedPasswordButton.classList.add(
      "fill-generated-password-button",
      "inline-menu-list-action",
    );
    fillGeneratedPasswordButton.setAttribute(
      "aria-label",
      this.getTranslation("fillGeneratedPassword"),
    );

    const passwordGeneratorHeading = globalThis.document.createElement("div");
    passwordGeneratorHeading.classList.add("password-generator-heading");
    passwordGeneratorHeading.textContent = this.getTranslation("fillGeneratedPassword");

    const passwordGeneratorContent = globalThis.document.createElement("div");
    passwordGeneratorContent.id = "password-generator-content";
    passwordGeneratorContent.classList.add("password-generator-content");
    passwordGeneratorContent.append(
      passwordGeneratorHeading,
      this.buildColorizedPasswordElement(generatedPassword),
    );

    fillGeneratedPasswordButton.append(buildSvgDomElement(keyIcon), passwordGeneratorContent);
    fillGeneratedPasswordButton.addEventListener(
      EVENTS.CLICK,
      this.handleFillGeneratedPasswordClick,
    );
    fillGeneratedPasswordButton.addEventListener(
      EVENTS.KEYUP,
      this.handleFillGeneratedPasswordKeyUp,
    );

    const refreshGeneratedPasswordButton = globalThis.document.createElement("button");
    refreshGeneratedPasswordButton.tabIndex = -1;
    refreshGeneratedPasswordButton.classList.add(
      "refresh-generated-password-button",
      "inline-menu-list-action",
    );
    refreshGeneratedPasswordButton.setAttribute(
      "aria-label",
      this.getTranslation("regeneratePassword"),
    );
    refreshGeneratedPasswordButton.appendChild(buildSvgDomElement(refreshIcon));
    refreshGeneratedPasswordButton.addEventListener(
      EVENTS.CLICK,
      this.handleRefreshGeneratedPasswordClick,
    );
    refreshGeneratedPasswordButton.addEventListener(
      EVENTS.KEYUP,
      this.handleRefreshGeneratedPasswordKeyUp,
    );

    passwordGeneratorActions.append(fillGeneratedPasswordButton, refreshGeneratedPasswordButton);

    this.passwordGeneratorContainer.appendChild(passwordGeneratorActions);
    this.inlineMenuListContainer.appendChild(this.passwordGeneratorContainer);
  }

  private renderLitPasswordGenerator(generatedPassword: string) {
    const characterDescriptors: Record<string, string> = {};
    for (const key of Object.values(specialCharacterToKeyMap)) {
      characterDescriptors[key] = this.getTranslation(key);
    }

    this.renderLit(
      InlineMenuPasswordGenerator({
        password: generatedPassword,
        headingText: this.getTranslation("fillGeneratedPassword"),
        theme: this.theme,
        i18n: {
          generatedPassword: this.getTranslation("generatedPassword"),
          lowercaseAriaLabel: this.getTranslation("lowercaseAriaLabel"),
          uppercaseAriaLabel: this.getTranslation("uppercaseAriaLabel"),
          regeneratePassword: this.getTranslation("regeneratePassword"),
          characterDescriptors,
        },
        handleFillPassword: () => this.postMessageToParent({ command: "fillGeneratedPassword" }),
        handleRefreshPassword: () =>
          this.postMessageToParent({ command: "refreshGeneratedPassword" }),
      }),
    );
  }

  /**
   * Builds the colorized password content element.
   *
   * @param password - The password to display.
   */
  private buildColorizedPasswordElement(password: string) {
    let ariaDescription = `${this.getTranslation("generatedPassword")}: `;
    const passwordContainer = globalThis.document.createElement("div");
    passwordContainer.classList.add("colorized-password");
    const appendPasswordCharacter = (character: string, type: string) => {
      const characterElement = globalThis.document.createElement("div");
      characterElement.classList.add(`password-${type}`);
      characterElement.textContent = character;

      passwordContainer.appendChild(characterElement);
    };

    const passwordArray = Array.from(password);
    for (let i = 0; i < passwordArray.length; i++) {
      const character = passwordArray[i];

      if (character.match(/\W/)) {
        appendPasswordCharacter(character, "special");
        ariaDescription += `${this.getTranslation(specialCharacterToKeyMap[character])} `;
        continue;
      }

      if (character.match(/\d/)) {
        appendPasswordCharacter(character, "number");
        ariaDescription += `${character} `;
        continue;
      }

      appendPasswordCharacter(character, "letter");
      ariaDescription +=
        character === character.toLowerCase()
          ? `${this.getTranslation("lowercaseAriaLabel")} ${character} `
          : `${this.getTranslation("uppercaseAriaLabel")} ${character} `;
    }

    passwordContainer.setAttribute("aria-label", ariaDescription);
    return passwordContainer;
  }

  /**
   * Handles the click event for the fill generated password button. Triggers
   * a message to the background script to fill the generated password.
   */
  private handleFillGeneratedPasswordClick = (event?: MouseEvent) => {
    /**
     * Reject synthetic events (not originating from the user agent)
     */
    if (event && !EventSecurity.isEventTrusted(event)) {
      return;
    }

    this.postMessageToParent({ command: "fillGeneratedPassword" });
  };

  /**
   * Handles the keyup event for the fill generated password button.
   *
   * @param event - The keyup event.
   */
  private handleFillGeneratedPasswordKeyUp = (event: KeyboardEvent) => {
    /**
     * Reject synthetic events (not originating from the user agent)
     */
    if (
      !EventSecurity.isEventTrusted(event) ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }

    if (event.code === "Space") {
      this.handleFillGeneratedPasswordClick();
      return;
    }

    if (
      event.code === "ArrowRight" &&
      event.target instanceof HTMLElement &&
      event.target.nextElementSibling
    ) {
      (event.target.nextElementSibling as HTMLElement).focus();
      event.target.parentElement?.classList.add("remove-outline");
      return;
    }
  };

  /**
   * Handles the click event of the password regenerator button.
   *
   * @param event - The click event.
   */
  private handleRefreshGeneratedPasswordClick = (event?: MouseEvent) => {
    /**
     * Reject synthetic events (not originating from the user agent)
     */
    if (event && !EventSecurity.isEventTrusted(event)) {
      return;
    }

    if (event) {
      (event.target as HTMLElement)
        .closest(".password-generator-actions")
        ?.classList.add("remove-outline");
    }

    this.postMessageToParent({ command: "refreshGeneratedPassword" });
  };

  /**
   * Handles the keyup event for the password regenerator button.
   *
   * @param event - The keyup event.
   */
  private handleRefreshGeneratedPasswordKeyUp = (event: KeyboardEvent) => {
    /**
     * Reject synthetic events (not originating from the user agent)
     */
    if (
      !EventSecurity.isEventTrusted(event) ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }

    if (event.code === "Space") {
      this.handleRefreshGeneratedPasswordClick();
      return;
    }

    if (
      event.code === "ArrowLeft" &&
      event.target instanceof HTMLElement &&
      event.target.previousElementSibling
    ) {
      (event.target.previousElementSibling as HTMLElement).focus();
      event.target.parentElement?.classList.remove("remove-outline");
      return;
    }
  };

  /**
   * Updates the generated password content element with the passed generated password.
   *
   * @param message - The message containing the generated password.
   */
  private handleUpdateAutofillInlineMenuGeneratedPassword(
    message: UpdateAutofillInlineMenuGeneratedPasswordMessage,
  ) {
    if (this.authStatus !== AuthenticationStatus.Unlocked || !message.generatedPassword) {
      return;
    }

    if (this.useLitComponents) {
      if (!this.inlineMenuListContainer.querySelector("[data-fill-generated-password]")) {
        this.resetInlineMenuContainer();
      }
      this.renderLitPasswordGenerator(message.generatedPassword);
      return;
    }

    const passwordGeneratorContentElement = this.inlineMenuListContainer.querySelector(
      "#password-generator-content",
    );
    const colorizedPasswordElement =
      passwordGeneratorContentElement?.querySelector(".colorized-password");
    if (!colorizedPasswordElement) {
      this.resetInlineMenuContainer();
      this.buildPasswordGenerator(message.generatedPassword);
      return;
    }

    colorizedPasswordElement.replaceWith(
      this.buildColorizedPasswordElement(message.generatedPassword),
    );
  }

  /**
   * Filters the ciphers to include only TOTP-related ones if the field is a TOTP field.
   * If the field is a TOTP field but no TOTP is present, it returns an empty array.
   *
   * @param ciphers - The list of ciphers to filter.
   * @returns The filtered list of ciphers or an empty list if no valid TOTP ciphers are present.
   */
  private getFilteredCiphersForTotpField(ciphers: InlineMenuCipherData[]): InlineMenuCipherData[] {
    if (!ciphers?.length) {
      return [];
    }

    const isTotpField =
      this.inlineMenuFillType === CipherType.Login &&
      ciphers.some((cipher) => cipher.login?.totpField);

    if (isTotpField) {
      return ciphers.filter((cipher) => cipher.login?.totp);
    }

    return ciphers;
  }

  /**
   * Updates the list items with the passed ciphers.
   * If no ciphers are passed, the no results inline menu is built.
   *
   * @param ciphers - The ciphers to display in the inline menu list.
   * @param showInlineMenuAccountCreation - Whether identity ciphers are shown on login fields.
   */
  private updateListItems({
    ciphers = [],
    showInlineMenuAccountCreation = false,
    inlineMenuFilterIsActive = false,
  }: UpdateAutofillInlineMenuListCiphersParams) {
    if (this.isPasskeyAuthInProgress) {
      return;
    }

    this.ciphers = this.getFilteredCiphersForTotpField(ciphers);
    this.currentCipherIndex = 0;
    this.showInlineMenuAccountCreation = showInlineMenuAccountCreation;
    this.inlineMenuFilterIsActive = inlineMenuFilterIsActive;
    this.resetInlineMenuContainer();

    if (!this.ciphers?.length) {
      this.buildNoResultsInlineMenuList();
      return;
    }

    if (this.useLitComponents) {
      this.loadLitPageOfCiphers();
      this.renderLitCipherList();
      return;
    }

    this.ciphersList = globalThis.document.createElement("ul");
    this.ciphersList.classList.add("inline-menu-list-actions");
    this.ciphersList.setAttribute("role", "list");
    this.setupCipherListScrollListeners();

    this.ciphersList.addEventListener(EVENTS.SCROLL, this.closeCipherMenu, { passive: true });
    this.ciphersList.addEventListener(EVENTS.MOUSELEAVE, this.handleCiphersListLeave);
    this.ciphersList.addEventListener(EVENTS.FOCUSOUT, this.handleCiphersListLeave);

    this.loadPageOfCiphers();

    this.inlineMenuListContainer.append(this.ciphersList, this.buildFooter());
  }

  private renderLitCipherList() {
    this.renderLit(
      InlineMenuCipherList({
        ciphers: this.ciphers.slice(0, this.currentCipherIndex),
        theme: this.theme,
        showPasskeysLabels: this.showPasskeysLabels,
        viewButtonText: this.getTranslation("view"),
        opensInANewWindowText: this.getTranslation("opensInANewWindow"),
        fillCredentialsForText: this.getTranslation("fillCredentialsFor"),
        logInWithPasskeyAriaLabel: this.getTranslation("logInWithPasskeyAriaLabel"),
        usernameText: this.getTranslation("username"),
        cardNumberEndsWithText: this.getTranslation("cardNumberEndsWith"),
        fillVerificationCodeText: this.getTranslation("fillVerificationCode"),
        totpCodeAria: this.getTranslation("totpCodeAria"),
        passkeysText: this.getTranslation("passkeys"),
        passwordsText: this.getTranslation("passwords"),
        handleFillCipher: (cipher) =>
          this.triggerFillCipherClickEvent(cipher, !!cipher.login?.passkey),
        handleViewCipher: (cipher) =>
          this.postMessageToParent({
            command: "viewSelectedCipher",
            inlineMenuCipherId: cipher.id,
          }),
        onTotpPeriodElapsed: () => this.postMessageToParent({ command: "refreshOverlayCiphers" }),
        onListEdgeReached:
          this.showInlineMenuAccountCreation || this.inlineMenuFilterIsActive
            ? () => this.getListEdgeActionElement()?.focus()
            : undefined,
        newItem: this.getLitCipherListActionProps(),
      }),
    );
    this.setupLitCipherListScrollListeners();
    this.newItemButtonElement = this.showInlineMenuAccountCreation
      ? (this.litHost?.querySelector<HTMLButtonElement>(
          "[data-testid='inline-menu-new-item-button']",
        ) ?? undefined)
      : undefined;
    this.showAllItemsButtonElement = this.inlineMenuFilterIsActive
      ? (this.litHost?.querySelector<HTMLButtonElement>(
          "[data-testid='inline-menu-show-all-items-button']",
        ) ?? undefined)
      : undefined;
  }

  private loadLitPageOfCiphers() {
    this.currentCipherIndex = Math.min(
      this.currentCipherIndex + this.showCiphersPerPage,
      this.ciphers.length,
    );
  }

  private setupLitCipherListScrollListeners() {
    const scrollEl = this.litHost?.querySelector<HTMLElement>("[data-cipher-list-scroll]");
    if (this.litCipherListScrollElement) {
      this.litCipherListScrollElement.removeEventListener(
        EVENTS.SCROLL,
        this.updateLitCiphersListOnScroll,
      );
      this.litCipherListScrollElement = undefined;
    }

    if (!scrollEl || this.allCiphersLoaded()) {
      return;
    }

    this.litCipherListScrollElement = scrollEl;
    this.ciphersListHeight = 0;
    scrollEl.addEventListener(EVENTS.SCROLL, this.updateLitCiphersListOnScroll, { passive: true });
  }

  private updateLitCiphersListOnScroll = (event: Event) => {
    event.stopPropagation();

    if (this.cipherListScrollIsDebounced) {
      return;
    }

    this.cipherListScrollIsDebounced = true;
    if (this.cipherListScrollDebounceTimeout) {
      clearTimeout(this.cipherListScrollDebounceTimeout);
    }
    this.cipherListScrollDebounceTimeout = globalThis.setTimeout(
      this.handleDebouncedLitScrollEvent,
      300,
    );
  };

  private handleDebouncedLitScrollEvent = () => {
    this.cipherListScrollIsDebounced = false;

    if (this.allCiphersLoaded() || !this.litCipherListScrollElement) {
      return;
    }

    if (!this.hasScrolledPastLoadThreshold(this.litCipherListScrollElement)) {
      return;
    }

    const previousIndex = this.currentCipherIndex;
    this.loadLitPageOfCiphers();
    if (this.currentCipherIndex === previousIndex) {
      return;
    }

    this.renderLitCipherList();
  };

  /**
   * Clears and resets the inline menu list container.
   * Disconnect Lit first so ref cleanups run before the host
   */
  private resetInlineMenuContainer() {
    if (this.inlineMenuListContainer) {
      if (this.litCipherListScrollElement) {
        this.litCipherListScrollElement.removeEventListener(
          EVENTS.SCROLL,
          this.updateLitCiphersListOnScroll,
        );
        this.litCipherListScrollElement = undefined;
      }
      if (this.litHost) {
        render(nothing, this.litHost);
      }
      this.closeCipherMenu();
      this.previewCipher(undefined);
      this.inlineMenuListContainer.innerHTML = "";
      this.passkeysHeadingElement = undefined;
      this.loginHeadingElement = undefined;
      this.newItemButtonElement = undefined;
      this.showAllItemsButtonElement = undefined;
      this.openVaultButtonElement = undefined;
    }
  }

  /**
   * Gets the action below the cipher list that keyboard navigation moves to at the list edges.
   */
  private getListEdgeActionElement() {
    return this.newItemButtonElement ?? this.showAllItemsButtonElement;
  }

  /**
   * Inline menu view that is presented when no ciphers are found for a given page.
   * Facilitates the ability to add a new vault item from the inline menu.
   */
  private buildNoResultsInlineMenuList() {
    if (this.useLitComponents) {
      this.renderLit(
        InlineMenuPrompt({
          message: this.getTranslation("noItemsToShow"),
          theme: this.theme,
          dataTestId: "inline-menu-empty-state",
          ...this.buildNewItemActionProps(false),
          secondaryAction: this.inlineMenuFilterIsActive
            ? this.buildShowAllItemsActionProps()
            : undefined,
        }),
      );
      this.newItemButtonElement =
        this.litHost?.querySelector<HTMLButtonElement>(
          "[data-testid='inline-menu-new-item-button']",
        ) ?? undefined;
      this.showAllItemsButtonElement = this.inlineMenuFilterIsActive
        ? (this.litHost?.querySelector<HTMLButtonElement>(
            "[data-testid='inline-menu-show-all-items-button']",
          ) ?? undefined)
        : undefined;
      return;
    }

    const noItemsMessage = globalThis.document.createElement("div");
    noItemsMessage.classList.add("no-items", "inline-menu-list-message");
    noItemsMessage.textContent = this.getTranslation(
      this.isFilledByLoginCipher() && !this.inlineMenuFilterIsActive
        ? "noLoginsForThisSite"
        : "noItemsToShow",
    );

    this.inlineMenuListContainer.append(noItemsMessage, this.buildFooter());
  }

  /**
   * Builds the line under the list: "New login", "Show all items" while the list is narrowed,
   * and "Open vault".
   */
  private buildFooter() {
    const footer = globalThis.document.createElement("div");
    footer.classList.add("inline-menu-list-footer");

    this.newItemButtonElement = this.buildFooterButton(
      "new-item-button",
      this.getNewItemButtonText(false),
      this.handleNewLoginVaultItemAction as EventListener,
    );
    this.newItemButtonElement.setAttribute("aria-label", this.getNewItemAriaLabel(false));
    this.newItemButtonElement.prepend(buildSvgDomElement(plusIcon));

    if (this.inlineMenuFilterIsActive) {
      this.showAllItemsButtonElement = this.buildFooterButton(
        "show-all-items-button",
        this.getTranslation("inlineMenuShowAllItems"),
        this.handleShowAllItemsAction,
      );
    }

    const openVaultText = this.getTranslation("openVault");
    this.openVaultButtonElement = this.buildFooterButton(
      "open-vault-button",
      openVaultText,
      this.handleOpenVaultAction,
    );
    this.openVaultButtonElement.setAttribute(
      "aria-label",
      `${openVaultText}, ${this.getTranslation("opensInANewWindow")}`,
    );

    footer.append(...this.getFooterButtons());
    return footer;
  }

  private buildFooterButton(id: string, text: string, handleClick: EventListener) {
    const button = globalThis.document.createElement("button");
    button.id = id;
    button.type = "button";
    button.tabIndex = -1;
    button.classList.add("inline-menu-list-footer-button", "inline-menu-list-action");
    button.textContent = text;
    button.addEventListener(EVENTS.CLICK, handleClick);
    button.addEventListener(EVENTS.KEYUP, this.handleNewItemButtonKeyUpEvent);

    return button;
  }

  private getFooterButtons(): HTMLButtonElement[] {
    return [
      this.newItemButtonElement,
      this.showAllItemsButtonElement,
      this.openVaultButtonElement,
    ].filter((button) => button !== undefined);
  }

  /**
   * Gets the new item text for the button based on the cipher type the focused field is filled by.
   */
  private getNewItemButtonText(showLogin: boolean) {
    if (this.isFilledByLoginCipher() || this.showInlineMenuAccountCreation || showLogin) {
      return this.getTranslation("newLogin");
    }

    if (this.isFilledByCardCipher()) {
      return this.getTranslation("newCard");
    }

    if (this.isFilledByIdentityCipher()) {
      return this.getTranslation("newIdentity");
    }

    return this.getTranslation("newItem");
  }

  /**
   * Gets the aria label for the new item button based on the cipher type the focused field is filled by.
   */
  private getNewItemAriaLabel(showLogin: boolean) {
    if (this.isFilledByLoginCipher() || this.showInlineMenuAccountCreation || showLogin) {
      return this.getTranslation("addNewLoginItemAria");
    }

    if (this.isFilledByCardCipher()) {
      return this.getTranslation("addNewCardItemAria");
    }

    if (this.isFilledByIdentityCipher()) {
      return this.getTranslation("addNewIdentityItemAria");
    }

    return this.getTranslation("addNewVaultItem");
  }

  /**
   * Gets the action rendered below the Lit cipher list: "New login" when suggesting account
   * creation, or "Show all items" when the list is filtered (the two never apply together).
   */
  private getLitCipherListActionProps(): InlineMenuCipherListNewItem | undefined {
    if (this.showInlineMenuAccountCreation) {
      return this.buildNewItemActionProps(true);
    }

    return this.inlineMenuFilterIsActive ? this.buildShowAllItemsActionProps() : undefined;
  }

  /**
   * Builds the props for the Lit "Show all items" action, which share the New Item action's treatment.
   */
  private buildShowAllItemsActionProps(): InlineMenuCipherListNewItem {
    const actionText = this.getTranslation("inlineMenuShowAllItems");

    return {
      actionText,
      i18n: { actionAria: actionText },
      handleAction: this.handleShowAllItemsAction,
      handleKeyUp: this.handleNewItemButtonKeyUpEvent,
      actionDataTestId: "inline-menu-show-all-items-button",
    };
  }

  /**
   * Handles the click event for the "Show all items" button.
   * Sends a message to the parent window to display the unfiltered ciphers.
   */
  private handleShowAllItemsAction = (event: Event) => {
    if (!EventSecurity.isEventTrusted(event)) {
      return;
    }

    this.postMessageToParent({ command: "showAllInlineMenuItems" });
  };

  private handleOpenVaultAction = (event: Event) => {
    if (!EventSecurity.isEventTrusted(event)) {
      return;
    }

    this.postMessageToParent({ command: "openVaultFromInlineMenu" });
  };

  /**
   * Builds the shared props for the Lit New Item action, used by both the
   * empty state prompt and the action rendered below the cipher list.
   */
  private buildNewItemActionProps(showLogin: boolean): InlineMenuCipherListNewItem {
    return {
      actionText: this.getNewItemButtonText(showLogin),
      i18n: { actionAria: this.getNewItemAriaLabel(showLogin) },
      icon: Plus,
      handleAction: (event) => this.handleNewLoginVaultItemAction(event as MouseEvent),
      handleKeyUp: this.handleNewItemButtonKeyUpEvent,
      actionDataTestId: "inline-menu-new-item-button",
    };
  }

  /**
   * Handles the click event for the new item button.
   * Sends a message to the parent window to add a new vault item.
   */
  private handleNewLoginVaultItemAction = (event: MouseEvent) => {
    /**
     * Reject synthetic events (not originating from the user agent)
     */
    if (!EventSecurity.isEventTrusted(event)) {
      return;
    }

    let addNewCipherType = this.inlineMenuFillType;

    if (this.showInlineMenuAccountCreation) {
      addNewCipherType = CipherType.Login;
    }

    this.postMessageToParent({
      command: "addNewVaultItem",
      addNewCipherType,
    });
  };

  /**
   * Loads a page of ciphers into the inline menu list container.
   */
  private loadPageOfCiphers() {
    const lastIndex = Math.min(
      this.currentCipherIndex + this.showCiphersPerPage,
      this.ciphers.length,
    );
    for (let cipherIndex = this.currentCipherIndex; cipherIndex < lastIndex; cipherIndex++) {
      this.ciphersList.appendChild(this.buildInlineMenuListActionsItem(this.ciphers[cipherIndex]));
      this.currentCipherIndex++;
    }

    if (!this.showPasskeysLabels && this.allCiphersLoaded()) {
      this.ciphersList.removeEventListener(EVENTS.SCROLL, this.updateCiphersListOnScroll);
    }
  }

  /**
   * Validates whether the list of ciphers has been fully loaded.
   */
  private allCiphersLoaded() {
    return this.currentCipherIndex >= this.ciphers.length;
  }

  /**
   * Sets up the scroll listeners for the ciphers list. These are used to trigger an update of
   * the list of ciphers when the user scrolls to the bottom of the list. Also sets up the
   * scroll listeners that reposition the passkeys and login headings when the user scrolls.
   */
  private setupCipherListScrollListeners() {
    const options: AddEventListenerOptions = { passive: true };
    this.ciphersList.addEventListener(EVENTS.SCROLL, this.updateCiphersListOnScroll, options);
    if (this.showPasskeysLabels) {
      this.ciphersList.addEventListener(
        EVENTS.SCROLL,
        this.useEventHandlersMemo(
          throttle(this.handleThrottledOnScrollEvent, 50),
          UPDATE_PASSKEYS_HEADINGS_ON_SCROLL,
        ),
        options,
      );
    }
  }

  /**
   * Handles updating the list of ciphers when the
   * user scrolls to the bottom of the list.
   */
  private updateCiphersListOnScroll = (event: Event) => {
    event.stopPropagation();

    if (this.cipherListScrollIsDebounced) {
      return;
    }

    this.cipherListScrollIsDebounced = true;
    if (this.cipherListScrollDebounceTimeout) {
      clearTimeout(this.cipherListScrollDebounceTimeout);
    }
    this.cipherListScrollDebounceTimeout = globalThis.setTimeout(
      this.handleDebouncedScrollEvent,
      300,
    );
  };

  /**
   * Debounced handler for updating the list of ciphers when the user scrolls to
   * the bottom of the list. Triggers at most once every 300ms.
   */
  private handleDebouncedScrollEvent = () => {
    this.cipherListScrollIsDebounced = false;
    const cipherListScrollTop = this.ciphersList.scrollTop;

    this.updatePasskeysHeadingsOnScroll(cipherListScrollTop);

    if (this.allCiphersLoaded()) {
      return;
    }

    if (this.hasScrolledPastLoadThreshold(this.ciphersList)) {
      this.loadPageOfCiphers();
    }
  };

  /**
   * Determines whether the given scrollable element has been scrolled far enough
   * to warrant loading the next page of ciphers. Caches the element's height on
   * first use so subsequent calls avoid an extra layout read.
   */
  private hasScrolledPastLoadThreshold(scrollElement: HTMLElement): boolean {
    if (!this.ciphersListHeight) {
      this.ciphersListHeight = scrollElement.offsetHeight;
    }

    const scrollableHeight = scrollElement.scrollHeight - this.ciphersListHeight;
    const scrollPercentage = (scrollElement.scrollTop / scrollableHeight) * 100;
    return !Number.isNaN(scrollPercentage) && scrollPercentage >= 80;
  }

  /**
   * Throttled handler for updating the passkeys and login headings when the user scrolls the ciphers list.
   *
   * @param event - The scroll event.
   */
  private handleThrottledOnScrollEvent = (event: Event) => {
    event.stopPropagation();

    this.updatePasskeysHeadingsOnScroll(this.ciphersList.scrollTop);
  };

  /**
   * Updates the passkeys and login headings when the user scrolls the ciphers list.
   *
   * @param cipherListScrollTop - The current scroll top position of the ciphers list.
   */
  private updatePasskeysHeadingsOnScroll = (cipherListScrollTop: number) => {
    if (!this.showPasskeysLabels) {
      return;
    }

    if (this.passkeysHeadingElement) {
      this.togglePasskeysHeadingAnchored(cipherListScrollTop);
      this.togglePasskeysHeadingBorder(cipherListScrollTop);
    }

    if (this.loginHeadingElement) {
      this.toggleLoginHeadingBorder(cipherListScrollTop);
    }
  };

  /**
   * Anchors the passkeys heading to the top of the last passkey item when the user scrolls.
   *
   * @param cipherListScrollTop - The current scroll top position of the ciphers list.
   */
  private togglePasskeysHeadingAnchored(cipherListScrollTop: number) {
    if (!this.passkeysHeadingElement || !this.lastPasskeysListItem) {
      return;
    }
    if (!this.passkeysHeadingHeight) {
      this.passkeysHeadingHeight = this.passkeysHeadingElement.offsetHeight;
    }

    const passkeysHeadingOffset = this.lastPasskeysListItem.offsetTop - this.passkeysHeadingHeight;
    if (cipherListScrollTop >= passkeysHeadingOffset) {
      this.passkeysHeadingElement.style.position = "relative";
      this.passkeysHeadingElement.style.top = `${passkeysHeadingOffset}px`;

      return;
    }

    this.passkeysHeadingElement.setAttribute("style", "");
  }

  /**
   * Toggles a border on the passkeys heading on scroll, adding it when the user has
   * scrolled at all and removing it once the user scrolls back to the top.
   *
   * @param cipherListScrollTop - The current scroll top position of the ciphers list.
   */
  private togglePasskeysHeadingBorder(cipherListScrollTop: number) {
    if (!this.passkeysHeadingElement) {
      return;
    }
    if (cipherListScrollTop < 1) {
      this.passkeysHeadingElement.classList.remove(this.headingBorderClass);
      return;
    }

    this.passkeysHeadingElement.classList.add(this.headingBorderClass);
  }

  /**
   * Toggles a border on  the login heading on scroll, adding it when the user has
   * scrolled past the last passkey item and removing it once the user scrolls back up.
   *
   * @param cipherListScrollTop - The current scroll top position of the ciphers list.
   */
  private toggleLoginHeadingBorder(cipherListScrollTop: number) {
    if (!this.loginHeadingElement || !this.lastPasskeysListItem) {
      return;
    }
    if (!this.lastPasskeysListItemHeight) {
      this.lastPasskeysListItemHeight = this.lastPasskeysListItem.offsetHeight;
    }

    const lastPasskeyOffset = this.lastPasskeysListItem.offsetTop + this.lastPasskeysListItemHeight;
    if (cipherListScrollTop < lastPasskeyOffset) {
      this.loginHeadingElement.classList.remove(this.headingBorderClass);
      return;
    }

    this.loginHeadingElement.classList.add(this.headingBorderClass);
  }

  /**
   * Builds the list item for a given cipher.
   *
   * @param cipher - The cipher to build the list item for.
   */
  private buildInlineMenuListActionsItem(cipher: InlineMenuCipherData) {
    this.buildPasskeysHeadingElements(cipher);

    const fillCipherElement = this.buildFillCipherElement(cipher);
    const menuButtonElement = this.buildCipherMenuButton(cipher);

    const cipherContainerElement = globalThis.document.createElement("div");
    cipherContainerElement.classList.add("cipher-container");
    cipherContainerElement.append(fillCipherElement, menuButtonElement);

    const inlineMenuListActionsItem = globalThis.document.createElement("li");
    inlineMenuListActionsItem.setAttribute("role", "listitem");
    inlineMenuListActionsItem.classList.add("inline-menu-list-actions-item");
    inlineMenuListActionsItem.classList.toggle(
      "matches-entered-username",
      !!cipher.matchesEnteredUsername,
    );
    inlineMenuListActionsItem.appendChild(cipherContainerElement);
    const previewCipher = () => {
      if (!this.cipherMenu) {
        // A passkey signs in without typing anything into the field.
        this.previewCipher(cipher.login?.passkey ? undefined : cipher.id);
      }
    };
    inlineMenuListActionsItem.addEventListener(EVENTS.MOUSEENTER, previewCipher);
    inlineMenuListActionsItem.addEventListener(EVENTS.FOCUSIN, previewCipher);

    if (this.showPasskeysLabels && cipher.login?.passkey) {
      this.lastPasskeysListItem = inlineMenuListActionsItem;
    }

    return inlineMenuListActionsItem;
  }

  /**
   * Builds the passkeys and login headings for the list of cipher items.
   *
   * @param cipher - The cipher that will follow the heading.
   */
  private buildPasskeysHeadingElements(cipher: InlineMenuCipherData) {
    if (!this.showPasskeysLabels || (this.passkeysHeadingElement && this.loginHeadingElement)) {
      return;
    }

    const passkeyData = cipher.login?.passkey;
    if (!this.passkeysHeadingElement && passkeyData) {
      this.passkeysHeadingElement = globalThis.document.createElement("li");
      this.passkeysHeadingElement.classList.add("inline-menu-list-heading");
      this.passkeysHeadingElement.textContent = this.getTranslation("passkeys");
      this.ciphersList.appendChild(this.passkeysHeadingElement);

      return;
    }

    if (!this.passkeysHeadingElement || this.loginHeadingElement || passkeyData) {
      return;
    }

    this.loginHeadingElement = globalThis.document.createElement("li");
    this.loginHeadingElement.classList.add("inline-menu-list-heading");
    this.loginHeadingElement.textContent = this.getTranslation("passwords");
    this.ciphersList.appendChild(this.loginHeadingElement);
  }

  /**
   * Builds the fill cipher button for a given cipher.
   * Wraps the cipher icon and details.
   *
   * @param cipher - The cipher to build the fill cipher button for.
   */
  private buildFillCipherElement(cipher: InlineMenuCipherData) {
    const cipherIcon = this.buildCipherIconElement(cipher);
    const cipherDetailsElement = this.buildCipherDetailsElement(cipher);

    const fillCipherElement = globalThis.document.createElement("button");
    fillCipherElement.tabIndex = -1;
    fillCipherElement.classList.add("fill-cipher-button", "inline-menu-list-action");
    fillCipherElement.setAttribute(
      "aria-label",
      `${
        cipher.login?.passkey
          ? this.getTranslation("logInWithPasskeyAriaLabel")
          : this.getTranslation("fillCredentialsFor")
      } ${cipher.name}`,
    );

    this.addFillCipherElementAriaDescription(fillCipherElement, cipher);
    fillCipherElement.append(cipherIcon, cipherDetailsElement);
    fillCipherElement.addEventListener(EVENTS.CLICK, this.handleFillCipherClickEvent(cipher));
    fillCipherElement.addEventListener(EVENTS.KEYUP, this.handleFillCipherKeyUpEvent);

    return fillCipherElement;
  }

  /**
   * Adds an aria description to the fill cipher button for a given cipher.
   *
   * @param fillCipherElement - The fill cipher button element.
   * @param cipher - The cipher to add the aria description for.
   */
  private addFillCipherElementAriaDescription(
    fillCipherElement: HTMLButtonElement,
    cipher: InlineMenuCipherData,
  ) {
    if (cipher.login) {
      const passkeyUserName = cipher.login.passkey?.userName || "";
      const username = cipher.login.username || passkeyUserName;
      if (username) {
        fillCipherElement.setAttribute(
          "aria-description",
          `${this.getTranslation("username")?.toLowerCase()}: ${username}`,
        );
      }
      return;
    }

    if (cipher.card) {
      const cardParts = cipher.card.split(", *");
      if (cardParts.length === 1) {
        const cardDigits = cardParts[0].startsWith("*") ? cardParts[0].substring(1) : cardParts[0];
        fillCipherElement.setAttribute(
          "aria-description",
          `${this.getTranslation("cardNumberEndsWith")} ${cardDigits}`,
        );
        return;
      }

      const cardBrand = cardParts[0];
      const cardDigits = cardParts[1];
      fillCipherElement.setAttribute(
        "aria-description",
        `${cardBrand}, ${this.getTranslation("cardNumberEndsWith")} ${cardDigits}`,
      );
    }
  }

  /**
   * Handles the click event for the fill cipher button.
   * Sends a message to the parent window to fill the selected cipher.
   *
   * @param cipher - The cipher to fill.
   */
  private handleFillCipherClickEvent = (cipher: InlineMenuCipherData) => {
    const usePasskey = !!cipher.login?.passkey;
    return this.useEventHandlersMemo(
      (event: Event) => {
        /**
         * Reject synthetic events (not originating from the user agent)
         */
        if (!EventSecurity.isEventTrusted(event)) {
          return;
        }

        this.triggerFillCipherClickEvent(cipher, usePasskey);
      },
      `${cipher.id}-fill-cipher-button-click-handler-${usePasskey ? "passkey" : ""}`,
    );
  };

  /**
   * Triggers a fill of the currently selected cipher.
   *
   * @param cipher - The cipher to fill.
   * @param usePasskey - Whether the cipher uses a passkey.
   * @param submitAfterFill - Whether to press the site's sign-in button once the fields are filled.
   */
  private triggerFillCipherClickEvent = (
    cipher: InlineMenuCipherData,
    usePasskey: boolean,
    submitAfterFill = false,
  ) => {
    if (usePasskey) {
      this.createPasskeyAuthenticatingLoader();
    }

    this.postMessageToParent({
      command: "fillAutofillInlineMenuCipher",
      inlineMenuCipherId: cipher.id,
      usePasskey,
      ...(submitAfterFill ? { submitAfterFill } : {}),
    });
  };

  /**
   * Handles the keyup event for the fill cipher button. Facilitates
   * selecting the next/previous cipher item on ArrowDown/ArrowUp. Also
   * facilitates moving keyboard focus to the 3-dot button on ArrowRight.
   *
   * @param event - The keyup event.
   */
  private handleFillCipherKeyUpEvent = (event: KeyboardEvent) => {
    const listenedForKeys = new Set(["ArrowDown", "ArrowUp", "ArrowRight"]);
    /**
     * Reject synthetic events (not originating from the user agent)
     */
    if (
      !EventSecurity.isEventTrusted(event) ||
      !listenedForKeys.has(event.code) ||
      !(event.target instanceof Element)
    ) {
      return;
    }

    event.preventDefault();

    const currentListItem = event.target.closest(".inline-menu-list-actions-item") as HTMLElement;
    if (event.code === "ArrowDown") {
      this.focusNextListItem(currentListItem);
      return;
    }

    if (event.code === "ArrowUp") {
      this.focusPreviousListItem(currentListItem);
      return;
    }

    (event.target.nextElementSibling as HTMLElement)?.focus();
  };

  /**
   * Handles the keyup event for the footer buttons. ArrowDown and ArrowUp return to the first and
   * last cipher. ArrowLeft and ArrowRight move along the footer, as do ArrowDown and ArrowUp when
   * there are no ciphers.
   *
   * @param event - The captured keyup event.
   */
  private handleNewItemButtonKeyUpEvent = (event: KeyboardEvent) => {
    const movesForward = event.code === "ArrowDown" || event.code === "ArrowRight";
    const movesBack = event.code === "ArrowUp" || event.code === "ArrowLeft";
    /**
     * Reject synthetic events (not originating from the user agent)
     */
    if (
      !EventSecurity.isEventTrusted(event) ||
      !(movesForward || movesBack) ||
      !(event.target instanceof Element)
    ) {
      return;
    }

    if (!this.ciphers.length || event.code === "ArrowLeft" || event.code === "ArrowRight") {
      this.focusAdjacentFooterButton(event.target, movesForward ? 1 : -1);
      return;
    }

    if (this.useLitComponents) {
      const fillButtons =
        this.inlineMenuListContainer.querySelectorAll<HTMLElement>("[data-fill-cipher]");
      const target =
        event.code === "ArrowDown" ? fillButtons[0] : fillButtons[fillButtons.length - 1];
      target?.focus();
      return;
    }

    const fillButtons = this.ciphersList.querySelectorAll<HTMLButtonElement>(".fill-cipher-button");
    fillButtons[event.code === "ArrowDown" ? 0 : fillButtons.length - 1]?.focus();
  };

  /**
   * Moves focus along the footer buttons, wrapping at both ends.
   *
   * @param currentButton - The button that received the keyboard event.
   * @param step - 1 for the next button, -1 for the one before.
   */
  private focusAdjacentFooterButton(currentButton: Element, step: 1 | -1) {
    const buttons = this.getFooterButtons();
    const currentIndex = buttons.findIndex((button) => button.contains(currentButton));
    buttons[(currentIndex + step + buttons.length) % buttons.length]?.focus();
  }

  /**
   * Asks the background to show a cipher's username over the focused field, or to take it away.
   * Nothing is typed into the page.
   *
   * @param cipherId - The cipher that is pointed at or focused, if any.
   */
  private previewCipher(cipherId: string | undefined) {
    if (this.previewedCipherId === cipherId) {
      return;
    }

    this.previewedCipherId = cipherId;
    this.postMessageToParent({
      command: "previewInlineMenuCipher",
      inlineMenuCipherId: cipherId,
    });
  }

  private handleCiphersListLeave = (event: MouseEvent | FocusEvent) => {
    const movedWithinList =
      event.relatedTarget instanceof Node && this.ciphersList.contains(event.relatedTarget);
    if (!movedWithinList && !this.cipherMenu) {
      this.previewCipher(undefined);
    }
  };

  /**
   * Builds the 3-dot button that opens the menu for a cipher.
   *
   * @param cipher - The cipher the menu acts on.
   */
  private buildCipherMenuButton(cipher: InlineMenuCipherData) {
    const button = globalThis.document.createElement("button");
    button.type = "button";
    button.tabIndex = -1;
    button.classList.add("cipher-menu-button");
    button.setAttribute("aria-label", `${this.getTranslation("options")}, ${cipher.name}`);
    button.setAttribute("aria-haspopup", "menu");
    button.setAttribute("aria-expanded", "false");
    button.append(buildSvgDomElement(optionsIcon));
    button.addEventListener(EVENTS.CLICK, (event) => {
      if (!EventSecurity.isEventTrusted(event)) {
        return;
      }

      const wasOpen = this.cipherMenu?.button === button;
      this.closeCipherMenu();
      if (!wasOpen) {
        this.openCipherMenu(cipher, button);
      }
    });
    button.addEventListener(EVENTS.KEYUP, this.handleCipherMenuButtonKeyUpEvent);

    return button;
  }

  private openCipherMenu(cipher: InlineMenuCipherData, button: HTMLButtonElement) {
    const { login } = cipher;
    const canSignIn =
      !!login &&
      !login.passkey &&
      !login.totpField &&
      this.isFilledByLoginCipher() &&
      !this.showInlineMenuAccountCreation;
    const send = (command: string) =>
      this.postMessageToParent({ command, inlineMenuCipherId: cipher.id });

    const menu = globalThis.document.createElement("div");
    menu.classList.add("cipher-menu");
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", `${this.getTranslation("options")}, ${cipher.name}`);
    const divider = globalThis.document.createElement("hr");
    const newWindow = this.getTranslation("opensInANewWindow");
    menu.append(
      ...(canSignIn
        ? [
            this.buildCipherMenuItem("fillAndSignIn", () =>
              this.triggerFillCipherClickEvent(cipher, false, true),
            ),
          ]
        : []),
      this.buildCipherMenuItem("fill", () =>
        this.triggerFillCipherClickEvent(cipher, !!login?.passkey),
      ),
      this.buildCipherMenuItem("view", () => send("viewSelectedCipher"), newWindow),
      this.buildCipherMenuItem("edit", () => send("editSelectedCipher"), newWindow),
      divider,
      this.buildCipherMenuItem("hideOnThisSite", () => send("hideInlineMenuOnSite")),
    );
    menu.addEventListener(EVENTS.KEYDOWN, this.handleCipherMenuKeyDownEvent);

    this.cipherMenu = { element: menu, button };
    button.setAttribute("aria-expanded", "true");
    button.closest(".inline-menu-list-actions-item")?.classList.add("menu-open");
    this.inlineMenuListContainer.append(menu);
    this.inlineMenuListContainer.addEventListener(
      EVENTS.MOUSEDOWN,
      this.handleMouseDownOutsideMenu,
    );
    this.placeCipherMenu(menu, button);
    menu.querySelector("button")?.focus();
  }

  private buildCipherMenuItem(translationKey: string, handleSelect: () => void, hint?: string) {
    const item = globalThis.document.createElement("button");
    const text = this.getTranslation(translationKey);
    item.type = "button";
    item.tabIndex = -1;
    item.setAttribute("role", "menuitem");
    item.setAttribute("data-action", translationKey);
    item.textContent = text;
    if (hint) {
      item.setAttribute("aria-label", `${text}, ${hint}`);
    }
    item.addEventListener(EVENTS.CLICK, (event) => {
      if (!EventSecurity.isEventTrusted(event)) {
        return;
      }

      this.closeCipherMenu();
      this.previewCipher(undefined);
      handleSelect();
    });

    return item;
  }

  /**
   * Places the menu under its button, or above it when there is no room below. When neither side
   * has room (a list of one or two logins), the frame grows for as long as the menu is open and
   * the visible box keeps its size.
   */
  private placeCipherMenu(menu: HTMLDivElement, button: HTMLButtonElement) {
    const edge = 4;
    const container = this.inlineMenuListContainer.getBoundingClientRect();
    const anchor = button.getBoundingClientRect();
    const below = anchor.bottom - container.top;
    const above = anchor.top - container.top - menu.offsetHeight;
    const fitsBelow = below + menu.offsetHeight + edge <= container.height;

    if (!fitsBelow && above >= edge) {
      menu.style.top = `${above}px`;
      return;
    }

    menu.style.top = `${below}px`;
    if (!fitsBelow) {
      const height = below + menu.offsetHeight + edge;
      this.inlineMenuListContainer.style.minHeight = `${height}px`;
      this.inlineMenuListContainer.style.setProperty(
        "--menu-room",
        `${height - container.height}px`,
      );
    }
  }

  private closeCipherMenu = () => {
    if (!this.cipherMenu) {
      return;
    }

    const { element, button } = this.cipherMenu;
    this.cipherMenu = undefined;
    element.remove();
    button.setAttribute("aria-expanded", "false");
    button.closest(".inline-menu-list-actions-item")?.classList.remove("menu-open");
    this.inlineMenuListContainer.style.minHeight = "";
    this.inlineMenuListContainer.style.removeProperty("--menu-room");
    this.inlineMenuListContainer.removeEventListener(
      EVENTS.MOUSEDOWN,
      this.handleMouseDownOutsideMenu,
    );
  };

  private handleMouseDownOutsideMenu = (event: MouseEvent) => {
    const target = event.target;
    const keepsMenu =
      target instanceof Node &&
      (this.cipherMenu?.element.contains(target) || this.cipherMenu?.button.contains(target));
    if (!keepsMenu) {
      this.closeCipherMenu();
      this.previewCipher(undefined);
    }
  };

  /**
   * Handles the keys inside an open 3-dot menu. Escape closes the menu and leaves the dropdown
   * open, so the event must not reach the page level handler, which closes the dropdown.
   */
  private handleCipherMenuKeyDownEvent = (event: KeyboardEvent) => {
    if (!EventSecurity.isEventTrusted(event) || !this.cipherMenu) {
      return;
    }

    const { element, button } = this.cipherMenu;
    if (event.code === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.closeCipherMenu();
      button.focus();
      return;
    }

    const items = Array.from(element.querySelectorAll("button"));
    const currentIndex = items.findIndex((item) => item === event.target);
    const nextIndex: Record<string, number> = {
      ArrowDown: (currentIndex + 1) % items.length,
      ArrowUp: (currentIndex - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    };
    if (event.code in nextIndex) {
      event.preventDefault();
      event.stopPropagation();
      items[nextIndex[event.code]].focus();
    }
  };

  /**
   * Handles the keyup event for the 3-dot button. ArrowDown and ArrowUp move to the next and
   * previous cipher, ArrowLeft returns to the fill button of the same cipher.
   *
   * @param event - The keyup event.
   */
  private handleCipherMenuButtonKeyUpEvent = (event: KeyboardEvent) => {
    const listenedForKeys = new Set(["ArrowDown", "ArrowUp", "ArrowLeft"]);
    /**
     * Reject synthetic events (not originating from the user agent)
     */
    if (
      !EventSecurity.isEventTrusted(event) ||
      !listenedForKeys.has(event.code) ||
      !(event.target instanceof Element)
    ) {
      return;
    }

    event.preventDefault();

    const currentListItem = event.target.closest(".inline-menu-list-actions-item") as HTMLElement;
    if (event.code === "ArrowDown") {
      this.focusNextListItem(currentListItem);
      return;
    }

    if (event.code === "ArrowUp") {
      this.focusPreviousListItem(currentListItem);
      return;
    }

    const previousSibling = event.target.previousElementSibling as HTMLElement;
    previousSibling?.focus();
  };

  /**
   * Builds the icon for a given cipher. Prioritizes the favicon from a given cipher url
   * and the default icon element within the extension. If neither are available, the
   * globe icon is used.
   *
   * @param cipher - The cipher to build the icon for.
   */
  private buildCipherIconElement(cipher: InlineMenuCipherData) {
    const cipherIcon = globalThis.document.createElement("span");
    cipherIcon.classList.add("cipher-icon");
    cipherIcon.setAttribute("aria-hidden", "true");

    if (cipher.icon?.image) {
      try {
        const url = new URL(cipher.icon.image);
        cipherIcon.style.backgroundImage = `url(${url.href})`;

        const dummyImageElement = globalThis.document.createElement("img");
        dummyImageElement.src = url.href;
        dummyImageElement.addEventListener("error", () => {
          cipherIcon.style.backgroundImage = "";
          cipherIcon.classList.add("cipher-icon");
          cipherIcon.append(buildSvgDomElement(globeIcon));
        });
        dummyImageElement.remove();

        return cipherIcon;
      } catch {
        // Silently default to the globe icon element if the image URL is invalid
      }
    }

    if (!cipher.icon?.icon) {
      cipherIcon.append(buildSvgDomElement(globeIcon));
      return cipherIcon;
    }

    if (cipher.icon.icon.includes("bwi-credit-card")) {
      cipherIcon.append(buildSvgDomElement(creditCardIcon));
      return cipherIcon;
    }

    if (cipher.icon.icon.includes("bwi-id-card")) {
      cipherIcon.append(buildSvgDomElement(idCardIcon));
      return cipherIcon;
    }

    if (cipher.icon.icon.includes("bwi-key")) {
      cipherIcon.append(buildSvgDomElement(keyIcon));
      return cipherIcon;
    }

    const iconClasses = cipher.icon.icon.split(" ");
    cipherIcon.classList.add("cipher-icon", "bwi", ...iconClasses);
    return cipherIcon;
  }

  /**
   * Builds the single line of text for a given cipher: its name, then its username, card number or
   * one-time code.
   *
   * @param cipher - The cipher to build the details for.
   */
  private buildCipherDetailsElement(cipher: InlineMenuCipherData) {
    const cipherDetailsElement = globalThis.document.createElement("span");
    cipherDetailsElement.classList.add("cipher-details");

    const cipherNameElement = this.buildCipherNameElement(cipher);
    if (cipherNameElement) {
      cipherDetailsElement.appendChild(cipherNameElement);
    }

    const { login } = cipher;
    if (login?.totpField && login.totp) {
      cipherDetailsElement.append(...this.buildTotpElements(cipher, login.totp));
      return cipherDetailsElement;
    }

    const subTitleText = this.getSubTitleText(cipher);
    const cipherSubtitleElement = cipher.name?.includes(subTitleText)
      ? null
      : this.buildCipherSubtitleElement(subTitleText);
    if (cipherSubtitleElement) {
      if (login?.passkey && !this.showPasskeysLabels) {
        cipherSubtitleElement.prepend(buildSvgDomElement(passkeyIcon));
      }
      cipherDetailsElement.appendChild(cipherSubtitleElement);
    }

    return cipherDetailsElement;
  }

  /**
   * Builds the one-time code and the seconds it has left. Asks for a new code when they run out.
   *
   * @param cipher - The cipher the code belongs to.
   * @param totpCode - The code to display.
   */
  private buildTotpElements(cipher: InlineMenuCipherData, totpCode: string): HTMLElement[] {
    const totpCodeSpan = globalThis.document.createElement("span");
    totpCodeSpan.classList.add("cipher-totp");
    totpCodeSpan.textContent = cipher.reprompt
      ? "●●●●●●"
      : `${totpCode.substring(0, 3)} ${totpCode.substring(3)}`;
    totpCodeSpan.setAttribute("aria-label", this.getTranslation("totpCodeAria"));
    totpCodeSpan.setAttribute("data-testid", "totp-code");

    const totpSecondsSpan = globalThis.document.createElement("span");
    totpSecondsSpan.classList.add("totp-sec-span");
    totpSecondsSpan.setAttribute("aria-label", this.getTranslation("totpSecondsSpanAria"));

    const intervalSeconds = cipher.login?.totpCodeTimeInterval ?? 30;
    const updateCountdown = () => {
      const elapsedSeconds = Math.round(Date.now() / 1000) % intervalSeconds;
      const totpSeconds = intervalSeconds - elapsedSeconds;
      totpSecondsSpan.textContent = `${totpSeconds} s`;
      /**
       * Design specifies a seven-second time span as the period where expiry is approaching.
       */
      totpSecondsSpan.classList.toggle("totp-sec-span-danger", totpSeconds <= 7);

      if (elapsedSeconds === 0) {
        this.postMessageToParent({ command: "refreshOverlayCiphers" });
      }
    };

    updateCountdown();
    const countdown = setInterval(() => {
      if (!totpSecondsSpan.isConnected) {
        clearInterval(countdown);
        return;
      }
      updateCountdown();
    }, 1000);

    return [totpCodeSpan, totpSecondsSpan];
  }

  /**
   * Builds the name element for a given cipher.
   *
   * @param cipher - The cipher to build the name element for.
   */
  private buildCipherNameElement(cipher: InlineMenuCipherData): HTMLSpanElement | null {
    if (!cipher.name) {
      return null;
    }

    const cipherNameElement = globalThis.document.createElement("span");
    cipherNameElement.classList.add("cipher-name");
    cipherNameElement.textContent = cipher.name;
    cipherNameElement.setAttribute("title", cipher.name);

    return cipherNameElement;
  }

  /**
   * Builds the subtitle element for a given cipher.
   *
   * @param subTitleText - The subtitle text to display.
   */
  private buildCipherSubtitleElement(subTitleText: string): HTMLSpanElement | null {
    if (!subTitleText) {
      return null;
    }

    const cipherSubtitleElement = globalThis.document.createElement("span");
    cipherSubtitleElement.classList.add("cipher-subtitle");
    cipherSubtitleElement.textContent = subTitleText;
    cipherSubtitleElement.setAttribute("title", subTitleText);

    return cipherSubtitleElement;
  }

  /**
   * Creates an indicator for the user that the passkey is being authenticated.
   */
  private createPasskeyAuthenticatingLoader() {
    this.isPasskeyAuthInProgress = true;
    this.resetInlineMenuContainer();

    if (this.useLitComponents) {
      this.renderLit(
        InlineMenuContainer({
          theme: this.theme,
          dataTestId: "inline-menu-passkey-authenticating",
          children: ActionButton({
            buttonText: this.getTranslation("authenticating"),
            isLoading: true,
            theme: this.theme,
            handleClick: () => {},
            dataTestId: "inline-menu-passkey-authenticating-button",
          }),
        }),
      );
    } else {
      const passkeyAuthenticatingLoader = globalThis.document.createElement("div");
      passkeyAuthenticatingLoader.classList.add("passkey-authenticating-loader");
      passkeyAuthenticatingLoader.textContent = this.getTranslation("authenticating");
      passkeyAuthenticatingLoader.appendChild(buildSvgDomElement(spinnerIcon));

      this.inlineMenuListContainer.append(passkeyAuthenticatingLoader);
    }

    globalThis.setTimeout(() => {
      this.isPasskeyAuthInProgress = false;
      this.postMessageToParent({ command: "checkAutofillInlineMenuButtonFocused" });
    }, 4000);
  }

  /**
   * Gets the subtitle text for a given cipher.
   *
   * @param cipher - The cipher to get the subtitle text for.
   */
  private getSubTitleText(cipher: InlineMenuCipherData): string {
    if (cipher.identity?.username) {
      return cipher.identity.username;
    }

    if (cipher.identity?.fullName) {
      return cipher.identity.fullName;
    }

    if (cipher.login) {
      return (
        cipher.login.username || cipher.login.passkey?.userName || this.getTranslation("noUsername")
      );
    }

    if (cipher.card) {
      return cipher.card;
    }

    return "";
  }

  /**
   * Validates whether the inline menu list iframe is currently focused.
   * If not focused, will check if the button element is focused.
   */
  private checkInlineMenuListFocused() {
    if (!this.isInitialized) {
      return;
    }
    if (globalThis.document.hasFocus()) {
      return;
    }

    if (this.isListHovered()) {
      globalThis.document.addEventListener(EVENTS.MOUSEOUT, this.handleMouseOutEvent);
      return;
    }

    this.postMessageToParent({ command: "checkAutofillInlineMenuButtonFocused" });
  }

  /**
   * Triggers a re-check of the list's focus status when the mouse leaves the list.
   */
  private handleMouseOutEvent = () => {
    globalThis.document.removeEventListener(EVENTS.MOUSEOUT, this.handleMouseOutEvent);
    this.checkInlineMenuListFocused();
  };

  /**
   * Validates whether the inline menu list iframe is currently hovered.
   */
  private isListHovered = () => {
    const hoveredElement = this.inlineMenuListContainer?.querySelector(":hover");
    return !!(
      hoveredElement &&
      (hoveredElement === this.inlineMenuListContainer ||
        this.inlineMenuListContainer.contains(hoveredElement))
    );
  };

  /**
   * Focuses the inline menu list iframe. The element that receives focus is
   * determined by the presence of the unlock button, new item button, or
   * the first cipher button.
   */
  private focusInlineMenuList() {
    if (!this.isInitialized) {
      return;
    }
    this.inlineMenuListContainer.setAttribute("role", "dialog");
    this.inlineMenuListContainer.setAttribute("aria-modal", "true");

    const unlockButtonElement = this.inlineMenuListContainer.querySelector(
      "#unlock-button, [data-testid='inline-menu-unlock-button']",
    ) as HTMLElement;
    if (unlockButtonElement) {
      unlockButtonElement.focus();
      return;
    }

    const firstListElement = this.inlineMenuListContainer.querySelector(
      ".inline-menu-list-action, [data-testid='inline-menu-save-login-button'], [data-testid='inline-menu-new-item-button'], [data-fill-cipher], [data-fill-generated-password]",
    ) as HTMLElement;
    firstListElement?.focus();
  }

  /**
   * Sets up the global listeners for the inline menu list iframe.
   */
  private setupInlineMenuListGlobalListeners() {
    this.setupGlobalListeners(this.inlineMenuListWindowMessageHandlers);
  }

  /**
   * Handles the resize observer event. Facilitates updating the height of the
   * inline menu list iframe when the height of the list changes.
   *
   * @param entries - The resize observer entries.
   */
  private handleResizeObserver = (entries: ResizeObserverEntry[]) => {
    for (let entryIndex = 0; entryIndex < entries.length; entryIndex++) {
      const entry = entries[entryIndex];
      if (entry.target !== this.inlineMenuListContainer) {
        continue;
      }

      const { height } = entry.contentRect;
      this.postMessageToParent({
        command: "updateAutofillInlineMenuListHeight",
        styles: { height: `${height}px` },
      });
      break;
    }
  };

  /**
   * Establishes a memoized event handler for a given event.
   *
   * @param eventHandler - The event handler to memoize.
   * @param memoIndex - The memo index to use for the event handler.
   */
  private useEventHandlersMemo = (eventHandler: EventListener, memoIndex: string) => {
    return this.eventHandlersMemo[memoIndex] || (this.eventHandlersMemo[memoIndex] = eventHandler);
  };

  /**
   * Focuses the next list item in the inline menu list. If the current list item is the last
   * item in the list, the footer is focused.
   *
   * @param currentListItem - The current list item.
   */
  private focusNextListItem(currentListItem: HTMLElement) {
    let nextListItem = currentListItem.nextSibling as HTMLElement;
    if (this.listItemIsHeadingElement(nextListItem)) {
      nextListItem = nextListItem.nextSibling as HTMLElement;
    }

    const nextSibling = nextListItem?.querySelector(".inline-menu-list-action") as HTMLElement;
    if (nextSibling) {
      nextSibling.focus();
      return;
    }

    this.getListEdgeActionElement()?.focus();
  }

  /**
   * Focuses the previous list item in the inline menu list. If the current list item is the first
   * item in the list, the footer is focused.
   *
   * @param currentListItem - The current list item.
   */
  private focusPreviousListItem(currentListItem: HTMLElement) {
    let previousListItem = currentListItem.previousSibling as HTMLElement;
    if (this.listItemIsHeadingElement(previousListItem)) {
      previousListItem = previousListItem.previousSibling as HTMLElement;
    }

    const previousSibling = previousListItem?.querySelector(
      ".inline-menu-list-action",
    ) as HTMLElement;
    if (previousSibling) {
      previousSibling.focus();
      return;
    }

    this.getListEdgeActionElement()?.focus();
  }

  /**
   * Identifies if the current focused field is filled by a login cipher.
   */
  private isFilledByLoginCipher = () => {
    return this.inlineMenuFillType === CipherType.Login;
  };

  /**
   * Identifies if the current focused field is filled by a card cipher.
   */
  private isFilledByCardCipher = () => {
    return this.inlineMenuFillType === CipherType.Card;
  };

  /**
   * Identifies if the current focused field is filled by an identity cipher.
   */
  private isFilledByIdentityCipher = () => {
    return this.inlineMenuFillType === CipherType.Identity;
  };

  /**
   * Identifies if the passed list item is a heading element.
   *
   * @param listItem - The list item to check.
   */
  private listItemIsHeadingElement = (listItem: HTMLElement) => {
    return listItem === this.passkeysHeadingElement || listItem === this.loginHeadingElement;
  };
}
