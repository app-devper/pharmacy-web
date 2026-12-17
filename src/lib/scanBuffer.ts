/** The fewest characters taken as a barcode; shorter is someone pressing keys. */
export const MIN_BARCODE = 3

export interface ScanStep {
  buffer: string
  /** The finished barcode. The Enter that ended it belongs to the scanner, not to the focused button. */
  scanned: string | null
}

/** The barcode a buffer holds, if it is long enough to be one. */
export function barcodeIn(buffer: string): string | null {
  const barcode = buffer.trim()
  return barcode.length >= MIN_BARCODE ? barcode : null
}

/** One key from a scanner that types like a keyboard and ends with Enter. */
export function scanKey(buffer: string, key: string): ScanStep {
  if (key === 'Enter') return { buffer: '', scanned: barcodeIn(buffer) }
  return { buffer: key.length === 1 ? buffer + key : buffer, scanned: null }
}
