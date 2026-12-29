import type { Page } from '@playwright/test';
import { Chat } from './Chat.ts';
import { EventDetailPage } from './EventDetailPage.ts';
import { EventFormPage } from './EventFormPage.ts';
import { EventListPage } from './EventListPage.ts';
import { EventRequestsPage } from './EventRequestsPage.ts';
import { FriendsPage } from './FriendsPage.ts';
import { GroupDetailPage } from './GroupDetailPage.ts';
import { GroupFormPage } from './GroupFormPage.ts';
import { GroupListPage } from './GroupListPage.ts';
import { GroupMembersPage } from './GroupMembersPage.ts';
import { Header } from './Header.ts';
import { LoginPage } from './LoginPage.ts';
import { OnboardingPage } from './OnboardingPage.ts';
import { PaymentGatewayPage } from './PaymentGatewayPage.ts';
import { PremiumPage } from './PremiumPage.ts';
import { ProfilePage } from './ProfilePage.ts';
import { PromotionSheet } from './PromotionSheet.ts';
import { SignUpPage } from './SignUpPage.ts';
import { VerifyEmailPage } from './VerifyEmailPage.ts';

/** One person's window with the app: every screen the tests go through. */
export class App {
  readonly header: Header;
  readonly login: LoginPage;
  readonly signUp: SignUpPage;
  readonly onboarding: OnboardingPage;
  readonly verifyEmail: VerifyEmailPage;
  readonly profile: ProfilePage;
  readonly friends: FriendsPage;
  readonly chat: Chat;
  readonly events: EventListPage;
  readonly event: EventDetailPage;
  readonly eventForm: EventFormPage;
  readonly eventRequests: EventRequestsPage;
  readonly groups: GroupListPage;
  readonly group: GroupDetailPage;
  readonly groupForm: GroupFormPage;
  readonly groupMembers: GroupMembersPage;
  readonly promotion: PromotionSheet;
  readonly paymentGateway: PaymentGatewayPage;
  readonly premium: PremiumPage;

  constructor(page: Page) {
    this.header = new Header(page);
    this.login = new LoginPage(page);
    this.signUp = new SignUpPage(page);
    this.onboarding = new OnboardingPage(page);
    this.verifyEmail = new VerifyEmailPage(page);
    this.profile = new ProfilePage(page);
    this.friends = new FriendsPage(page);
    this.chat = new Chat(page);
    this.events = new EventListPage(page);
    this.event = new EventDetailPage(page);
    this.eventForm = new EventFormPage(page);
    this.eventRequests = new EventRequestsPage(page);
    this.groups = new GroupListPage(page);
    this.group = new GroupDetailPage(page);
    this.groupForm = new GroupFormPage(page);
    this.groupMembers = new GroupMembersPage(page);
    this.promotion = new PromotionSheet(page);
    this.paymentGateway = new PaymentGatewayPage(page);
    this.premium = new PremiumPage(page);
  }
}
