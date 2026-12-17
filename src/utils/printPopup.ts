/** How long to wait for the popup's load event before printing anyway. */
const LOAD_TIMEOUT_MS = 500

/** Writes a page into a popup and prints it once it has loaded, once. */
export function printPopup(popup: Window, html: string): void {
  let printed = false
  const print = () => {
    if (printed || popup.closed) return
    printed = true
    popup.focus()
    popup.print()
  }
  popup.document.open()
  popup.document.write(html)
  popup.document.close()
  popup.onload = print
  // The load event may have fired before we listened for it.
  setTimeout(print, LOAD_TIMEOUT_MS)
}
