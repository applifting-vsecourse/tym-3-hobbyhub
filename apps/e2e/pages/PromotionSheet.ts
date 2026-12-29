import type { Locator, Page } from '@playwright/test';

/** Promoting an event; without premium the same sheet offers to buy it. */
export class PromotionSheet {
  readonly sheet: Locator;

  constructor(page: Page) {
    this.sheet = page.getByRole('dialog', { name: 'Propagace akce' });
  }

  async subscribe(): Promise<void> {
    await this.sheet.getByRole('button', { name: /^Předplatit/ }).click();
  }

  async confirm(): Promise<void> {
    await this.sheet.getByRole('button', { name: 'Propagovat akci' }).click();
  }
}
