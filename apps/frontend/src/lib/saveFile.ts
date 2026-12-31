/** Hands the browser a file from the server to save. */
export const saveFile = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  // Not at once: Safari and iOS WebKit read the file after the click, and a
  // blob revoked by then is saved empty or not at all.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
