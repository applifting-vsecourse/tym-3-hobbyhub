import type { Locator, Page } from '@playwright/test';

export class PremiumPage {
  readonly content: Locator;
  /** Greets a new member once, right after paying. */
  readonly welcome: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.content = page.getByRole('main');
    this.welcome = page.getByRole('dialog', {
      name: 'Vítejte mezi členy Premium',
    });
  }

  async open(): Promise<void> {
    await this.page.goto('/premium');
  }

  /** On to what the member was buying premium for. */
  async continueFromWelcome(): Promise<void> {
    await this.welcome.getByRole('button', { name: /^Pokračovat/ }).click();
  }
}
