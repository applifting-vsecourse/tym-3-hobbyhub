import type { Locator, Page } from '@playwright/test';

/** Getting an event noticed: the choice of how, then confirming the promotion. */
export class PromotionSheet {
  /** What to do for the event; without premium the offer to buy it. */
  readonly choice: Locator;
  /** Whom the promotion reaches, before and after it is confirmed. */
  readonly confirmation: Locator;

  constructor(page: Page) {
    this.choice = page.getByRole('dialog', { name: 'Zviditelnit akci' });
    this.confirmation = page.getByRole('dialog', { name: 'Propagace akce' });
  }

  async subscribe(): Promise<void> {
    await this.choice.getByRole('button', { name: /^Předplatit/ }).click();
  }

  async choosePromotion(): Promise<void> {
    await this.choice
      .getByRole('button', { name: 'Propagovat', exact: true })
      .click();
  }

  async confirm(): Promise<void> {
    await this.confirmation
      .getByRole('button', { name: 'Propagovat akci' })
      .click();
  }
}
