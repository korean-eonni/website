/** Only pass through a stored manufacturer's code. Never derive one from an SKU. */
export function productGtin(barcode?: string | null): string | undefined {
  const digits = barcode?.trim().replace(/[ -]/g, '')
  if (!digits || !/^(?:\d{8}|\d{12,14})$/.test(digits)) return
  // Merchant Center does not accept restricted-distribution or coupon codes.
  const prefix = digits.length === 14 ? digits.slice(1) : digits.length === 12 ? '0' + digits : digits
  if (/^(?:0[24]|2|98|99)/.test(prefix) || /^0+$/.test(digits)) return
  let total = 0
  for (let i = digits.length - 1, weight = 1; i >= 0; i--, weight = 4 - weight) {
    total += Number(digits[i]) * weight
  }
  if (total % 10 === 0) return digits
}
