export const VITA_ID = 'medicube-deep-vita-c-daily-quick-mask-зв-44'
export const VITA_NAME = 'Medicube Deep Vita C Daily Quick Mask'
export const VITA_THRESHOLD = 3000
/** 27.12.2026: на подарунки йдуть усі упаковки, запасу не лишаємо. */
export const VITA_MIN_REMAINING = 0
/** Акція діє до 30.12.2026 включно, далі подарунок і постер зникають самі. */
export const VITA_ENDS = Date.parse('2026-12-31T00:00:00+02:00')

// Спочатку враховуємо оплачені упаковки з цього ж замовлення.
export function qualifiesForVita(total: number, stock: number, buying = 0) {
  return total >= VITA_THRESHOLD && stock - buying > VITA_MIN_REMAINING
}
