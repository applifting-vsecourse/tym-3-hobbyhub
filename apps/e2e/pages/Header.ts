import type { Locator, Page } from '@playwright/test';

export class Header {
  readonly userMenu: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.userMenu = page.getByRole('button', { name: 'Uživatelské menu' });
  }

  async openHome(): Promise<void> {
    await this.page.goto('/');
  }

  async goTo(section: 'Akce' | 'Skupiny' | 'Přátelé'): Promise<void> {
    await this.page
      .getByRole('navigation', { name: 'Hlavní navigace' })
      .getByRole('link', { name: section, exact: true })
      .click();
  }

  async openProfile(): Promise<void> {
    await this.userMenu.click();
    await this.page.getByRole('menuitem', { name: 'Můj profil' }).click();
  }

  /** Opens the bell and in it the one notification that says all the texts. */
  async openNotification(...texts: string[]): Promise<void> {
    await this.page.getByRole('button', { name: /^Notifikace/ }).click();
    await this.notification(...texts).click();
  }

  notification(...texts: string[]): Locator {
    return texts.reduce(
      (links, text) => links.filter({ hasText: text }),
      this.page.getByRole('dialog').getByRole('link'),
    );
  }
}
