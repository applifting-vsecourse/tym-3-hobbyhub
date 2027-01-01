import type { Page } from '@playwright/test';
import { pickActivity, pickAddress } from './fields.ts';

export class EventFormPage {
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async openFromHeader(): Promise<void> {
    await this.page
      .getByRole('banner')
      .getByRole('link', { name: 'Přidat akci' })
      .click();
  }

  async publish(event: {
    activity: string;
    title: string;
    /** YYYY-MM-DD */
    date: string;
    /** HH:MM */
    time: string;
    address: string;
    minimum: number;
    maximum: number;
    description: string;
  }): Promise<void> {
    const { page } = this;
    await pickActivity(page, 'Aktivita', event.activity);
    await page.getByLabel('Název', { exact: true }).fill(event.title);
    await this.continue();
    await page.getByLabel('Datum').fill(event.date);
    await page.getByLabel('Čas od').fill(event.time);
    await this.continue();
    await pickAddress(page, 'Najít adresu', event.address);
    await this.continue();
    await page
      .getByRole('textbox', { name: 'Minimální počet účastníků' })
      .fill(String(event.minimum));
    await page
      .getByRole('textbox', { name: 'Maximální počet účastníků' })
      .fill(String(event.maximum));
    await this.continue();
    await page.getByLabel('Popis akce').fill(event.description);
    await page.getByRole('button', { name: 'Zveřejnit akci' }).click();
  }

  private async continue(): Promise<void> {
    await this.page.getByRole('button', { name: 'Pokračovat' }).click();
  }
}
