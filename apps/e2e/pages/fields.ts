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

const pickPlace = async (
  page: Page,
  field: string,
  place: string,
  { search, list }: { search: string; list: string },
): Promise<void> => {
  await page.getByRole('combobox', { name: field }).click();
  await page.getByRole('combobox', { name: search }).fill(place);
  await page
    .getByRole('listbox', { name: list })
    .getByRole('option', { name: place })
    .click();
};

export const pickAddress = (
  page: Page,
  field: string,
  address: string,
): Promise<void> =>
  pickPlace(page, field, address, {
    search: 'Ulice a číslo, město',
    list: 'Nalezené adresy',
  });

/** Where someone lives: the same search, which takes a town or its part too. */
export const pickHome = (
  page: Page,
  field: string,
  place: string,
): Promise<void> =>
  pickPlace(page, field, place, {
    search: 'Město, čtvrť nebo ulice',
    list: 'Nalezená místa',
  });
