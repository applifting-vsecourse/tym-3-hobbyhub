import type { Page } from '@playwright/test';

// The app's own comboboxes, the same on every screen that has them.

export const pickActivity = async (
  page: Page,
  field: string,
  activity: string,
): Promise<void> => {
  await page.getByRole('combobox', { name: field }).click();
  await page.getByRole('combobox', { name: 'Hledat aktivitu…' }).fill(activity);
  await page
    .getByRole('listbox', { name: 'Aktivity' })
    .getByRole('option')
    // The option names its category too, and "Tenis" is a part of "Stolní tenis".
    .filter({ has: page.getByText(activity, { exact: true }) })
    .click();
};

export const pickAddress = async (
  page: Page,
  field: string,
  address: string,
): Promise<void> => {
  await page.getByRole('combobox', { name: field }).click();
  await page
    .getByRole('combobox', { name: 'Ulice a číslo, město' })
    .fill(address);
  await page
    .getByRole('listbox', { name: 'Nalezené adresy' })
    .getByRole('option', { name: address })
    .click();
};
