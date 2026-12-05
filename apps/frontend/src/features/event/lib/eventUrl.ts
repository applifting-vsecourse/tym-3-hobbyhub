/** The address of an event's page to send to others; with an invite link for a private one (#301). */
export const eventUrl = (eventId: string, invite?: string) => {
  const url = `${window.location.origin}/events/${eventId}`
  return invite ? `${url}?invite=${encodeURIComponent(invite)}` : url
}
