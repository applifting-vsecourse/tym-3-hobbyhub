import type { Page } from '@playwright/test';

export class LoginPage {
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async open(): Promise<void> {
    await this.page.goto('/login');
  }

  async signIn({
    email,
    password,
  }: {
    email: string;
    password: string;
  }): Promise<void> {
    await this.page.getByLabel('E-mail').fill(email);
    await this.page.getByLabel('Heslo', { exact: true }).fill(password);
    await this.page
      .getByRole('button', { name: 'Přihlásit se', exact: true })
      .click();
  }
}
