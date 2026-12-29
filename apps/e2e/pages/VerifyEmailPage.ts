import type { Locator, Page } from '@playwright/test';

export class VerifyEmailPage {
  readonly title: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.title = page.getByRole('heading', { level: 1 });
  }

  async openLink(link: string): Promise<void> {
    await this.page.goto(link);
  }
}
