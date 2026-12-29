import type { Page } from '@playwright/test';
import { pickActivity, pickAddress } from './fields.ts';

export class GroupFormPage {
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async create(group: {
    name: string;
    activity: string;
    address: string;
    approval: 'Otevřená, bez schvalování' | 'Na schválení';
    description: string;
  }): Promise<void> {
    const { page } = this;
    await page.getByLabel('Název skupiny').fill(group.name);
    await pickActivity(page, 'Aktivita', group.activity);
    await pickAddress(page, 'Místo setkání', group.address);
    await page
      .getByRole('radiogroup', { name: 'Přijímání členů' })
      .getByRole('radio', { name: group.approval })
      .check();
    await page.getByLabel('Popis', { exact: true }).fill(group.description);
    await page.getByRole('button', { name: 'Vytvořit skupinu' }).click();
  }
}
