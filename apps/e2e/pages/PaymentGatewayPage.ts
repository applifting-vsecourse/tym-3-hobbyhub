import type { Page } from '@playwright/test';

/** The app's mock payment gateway: nothing is charged. */
export class PaymentGatewayPage {
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async payWithCard(number: string): Promise<void> {
    await this.page
      .getByRole('radiogroup', { name: 'Testovací karta' })
      .getByRole('radio', { name: number })
      .check();
    await this.page.getByRole('button', { name: /^Zaplatit/ }).click();
  }
}
