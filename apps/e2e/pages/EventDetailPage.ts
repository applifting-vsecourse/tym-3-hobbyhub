import type { Locator, Page } from '@playwright/test';

export class EventDetailPage {
  readonly title: Locator;
  readonly content: Locator;
  /** Seats, the state of one's own request, the organizer and their tools. */
  readonly roster: Locator;
  /** Shown once the server has taken the request. */
  readonly requestSent: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.title = page.getByRole('heading', { level: 1 });
    this.content = page.getByRole('main');
    this.roster = page.getByRole('complementary', { name: 'Soupiska' });
    this.requestSent = page.getByRole('dialog', { name: 'Žádost je odeslaná' });
  }

  async open({ id }: { id: string }): Promise<void> {
    await this.page.goto(`/events/${id}`);
  }

  async askToJoin(message: string): Promise<void> {
    await this.roster.getByRole('button', { name: 'Požádat o účast' }).click();
    const sheet = this.page.getByRole('dialog', { name: 'Požádat o účast' });
    await sheet.getByLabel('Zpráva organizátorovi (nepovinné)').fill(message);
    await sheet.getByRole('button', { name: 'Odeslat žádost' }).click();
  }

  async openBoost(): Promise<void> {
    await this.roster
      .getByRole('button', { name: /^Zviditelnit akci/ })
      .click();
  }
}
