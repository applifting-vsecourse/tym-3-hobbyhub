import { within } from "@testing-library/react"

/**
 * The named buttons of a dialog in the order they are shown, each with its
 * variant: which one comes first and which one stands out.
 */
export const buttonLooks = (dialog: HTMLElement, names: string[]) =>
  within(dialog)
    .getAllByRole("button")
    .filter((button) => names.includes(button.textContent))
    .map((button) => [button.textContent, button.dataset.variant])
