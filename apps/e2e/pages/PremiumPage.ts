import type { Locator, Page } from '@playwright/test';

export class PremiumPage {
  readonly content: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.content = page.getByRole('main');
  }

  async open(): Promise<void> {
    await this.page.goto('/premium');
  }
}
