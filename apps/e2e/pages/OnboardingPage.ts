import type { Locator, Page } from '@playwright/test';
import { pickActivity, pickAddress } from './fields.ts';

export class OnboardingPage {
  readonly title: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.title = page.getByRole('heading', { level: 1 });
  }

  async chooseActivity(activity: string): Promise<void> {
    await pickActivity(this.page, 'Přidat aktivitu', activity);
    await this.continue();
  }

  async chooseAddress(address: string): Promise<void> {
    await pickAddress(this.page, 'Adresa', address);
    await this.continue();
  }

  async introduceAs(bio: string): Promise<void> {
    await this.page.getByLabel('Krátké bio (nepovinné)').fill(bio);
    await this.page
      .getByRole('button', { name: 'Dokončit', exact: true })
      .click();
  }

  private async continue(): Promise<void> {
    await this.page
      .getByRole('button', { name: 'Pokračovat', exact: true })
      .click();
  }
}
