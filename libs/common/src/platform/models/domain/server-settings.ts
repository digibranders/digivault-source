export class ServerSettings {
  disableUserRegistration: boolean;
  /** Always on: the pop-ups sell plans and introduce apps that DigiVault does not have. */
  suppressOnboardingInterstitials: boolean;
  disableEmailVerification: boolean;
  disableOpenInviteLinkEmailVerification: boolean;

  constructor(data?: Partial<ServerSettings>) {
    this.disableUserRegistration = data?.disableUserRegistration ?? false;
    this.suppressOnboardingInterstitials = true;
    this.disableEmailVerification = data?.disableEmailVerification ?? false;
    this.disableOpenInviteLinkEmailVerification =
      data?.disableOpenInviteLinkEmailVerification ?? false;
  }
}
