/** Whether a dialog covers the page, so page-level keys must not act behind it. */
export function dialogOpen(): boolean {
  return document.querySelector('[role="dialog"]') !== null
}

/**
 * Whether the open dialog keeps the scanner from adding to the cart behind
 * it. The receipt does not (data-allow-scan): its bill is done, and scanning
 * the next customer's first item is how the next bill starts.
 */
export function dialogBlocksScan(): boolean {
  return document.querySelector('[role="dialog"]:not([data-allow-scan])') !== null
}
