import type { Locator, Page } from '@playwright/test';
import { pickHome } from './fields.ts';

export class OnboardingPage {
  readonly title: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.title = page.getByRole('heading', { level: 1 });
  }

  /** The step asks for at least three. */
  async chooseActivities(activities: readonly string[]): Promise<void> {
    for (const activity of activities) {
      await this.page
        .getByRole('button', { name: activity, exact: true })
        .click();
    }
    await this.continue();
  }

  async chooseAddress(address: string): Promise<void> {
    await pickHome(this.page, 'Město nebo čtvrť', address);
    await this.continue();
  }

  async introduceAs(bio: string): Promise<void> {
    await this.page.getByLabel('Něco o tobě (nepovinné)').fill(bio);
    await this.page
      .getByRole('button', { name: 'Dokončit', exact: true })
      .click();
  }

  /** From the events the onboarding ends with to the list of all of them. */
  async openAllEvents(): Promise<void> {
    await this.page
      .getByRole('link', { name: 'Zobrazit všechny akce' })
      .click();
  }

  // The button says how many activities are picked too.
  private async continue(): Promise<void> {
    await this.page.getByRole('button', { name: /^Pokračovat/ }).click();
  }
}
