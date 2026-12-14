/**
 * Leaves the app for the payment gateway, or comes back from it: a full page
 * load, as with a real gateway on its own domain. Its own function so the
 * tests can watch where it goes.
 */
export const goTo = (url: string) => {
  window.location.assign(url)
}
