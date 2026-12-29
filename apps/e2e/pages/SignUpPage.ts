import type { Page } from '@playwright/test';

export class SignUpPage {
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async open(): Promise<void> {
    await this.page.goto('/signup');
  }

  async signUp(person: {
    nickname: string;
    email: string;
    password: string;
    birthYear: number;
    gender: 'Muž' | 'Žena';
  }): Promise<void> {
    const { page } = this;
    await page.getByLabel('Přezdívka').fill(person.nickname);
    await page.getByLabel('E-mail').fill(person.email);
    await page.getByLabel('Heslo', { exact: true }).fill(person.password);
    await page.getByLabel('Zopakujte heslo').fill(person.password);
    await page.getByLabel('Rok narození').fill(String(person.birthYear));
    await page.getByRole('combobox', { name: 'Pohlaví' }).click();
    await page.getByRole('option', { name: person.gender }).click();
    await page.getByRole('checkbox', { name: /alespoň 18 let/ }).check();
    await page
      .getByRole('checkbox', { name: /Souhlasím s podmínkami používání/ })
      .check();
    await page
      .getByRole('button', { name: 'Vytvořit účet a pokračovat' })
      .click();
  }
}
