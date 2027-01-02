export const ROUTES = {
  home: "/",
  login: "/login",
  signup: "/signup",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  verifyEmail: "/verify-email",
  designSystem: "/design-system",
  terms: "/terms",
  privacy: "/privacy",
  safety: "/safety",
  groups: "/groups",
  newGroup: "/groups/new",
  events: "/events",
  newEvent: "/events/new",
  myEvents: "/my-events",
  myEventsHistory: "/my-events/history",
  myEventsSaved: "/my-events/saved",
  friends: "/friends",
  // ADR-0044: Najdi parťáka.
  partners: "/partners",
  notifications: "/notifications",
  // ADR-0061: where the link to unsubscribe in an e-mail leads; public.
  unsubscribe: "/unsubscribe",
  // ADR-0049: private messages; the page of one conversation is /messages/$friendId.
  messages: "/messages",
  profile: "/profile",
  profileEdit: "/profile/edit",
  profileRatings: "/profile/ratings",
  // Nastavení: the list of groups on a phone, the first group on a computer.
  settings: "/profile/settings",
  settingsAccount: "/profile/settings/account",
  settingsPrivacy: "/profile/settings/privacy",
  // The address the link in every notification e-mail leads to.
  settingsEmails: "/profile/settings/emails",
  settingsLanguage: "/profile/settings/language",
  settingsAppearance: "/profile/settings/appearance",
  settingsLegal: "/profile/settings/legal",
  settingsData: "/profile/settings/data",
  // ADR-0058: every payment of the signed-in user.
  payments: "/profile/settings/payments",
  onboarding: "/onboarding",
  // What the onboarding ends with: a few events to join.
  onboardingEvents: "/onboarding/events",
  // ADR-0032: HobbyHub Premium, and the mock payment gateway's page.
  premium: "/premium",
  mockCheckout: "/mock-gateway/checkout",
  // ADR-0010: the administration, its own sign-in and shell.
  admin: "/admin",
  adminLogin: "/admin/login",
  adminForgotPassword: "/admin/forgot-password",
  adminSetPassword: "/admin/set-password",
  // ADR-0046: the code after the password, and setting MFA up.
  adminTwoFactor: "/admin/two-factor",
  adminMfaSetup: "/admin/mfa-setup",
  adminUsers: "/admin/users",
  adminEvents: "/admin/events",
  adminGroups: "/admin/groups",
  adminAdministrators: "/admin/administrators",
  adminReports: "/admin/reports",
  adminAuditLog: "/admin/audit-log",
} as const
