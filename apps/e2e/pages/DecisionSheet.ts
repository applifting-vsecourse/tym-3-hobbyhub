import type { Locator, Page } from '@playwright/test';

/** A person waiting for a decision, and the sheet that confirms it: the same for events and groups. */
export class DecisionSheet {
  private readonly page: Page;
  private readonly requests: Locator;

  constructor(page: Page) {
    this.page = page;
    this.requests = page.getByRole('main').getByRole('article');
  }

  requestOf(nickname: string): Locator {
    return this.requests.filter({
      has: this.page.getByRole('heading', { name: nickname }),
    });
  }

  async approve(nickname: string): Promise<void> {
    await this.requestOf(nickname)
      .getByRole('button', { name: 'Schválit' })
      .click();
    await this.page
      .getByRole('dialog', { name: 'Schválit žádost?' })
      .getByRole('button', { name: /^Schválit/ })
      .click();
  }

  async reject(nickname: string, message: string): Promise<void> {
    await this.requestOf(nickname)
      .getByRole('button', { name: 'Zamítnout' })
      .click();
    const sheet = this.page.getByRole('dialog', { name: 'Zamítnout žádost?' });
    await sheet.getByLabel('Zpráva pro žadatele (nepovinné)').fill(message);
    await sheet.getByRole('button', { name: /^Zamítnout/ }).click();
  }
}
