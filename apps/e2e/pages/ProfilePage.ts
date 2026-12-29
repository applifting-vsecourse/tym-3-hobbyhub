import type { Locator, Page } from '@playwright/test';

/** One's own profile, and the one of somebody else. */
export class ProfilePage {
  readonly nickname: Locator;
  readonly content: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.nickname = page.getByRole('heading', { level: 1 });
    this.content = page.getByRole('main');
  }

  async writeMessage(): Promise<void> {
    await this.page.getByRole('button', { name: 'Napsat zprávu' }).click();
  }
}
