export const VITA_ID = 'medicube-deep-vita-c-daily-quick-mask-зв-44'
export const VITA_NAME = 'Medicube Deep Vita C Daily Quick Mask'
export const VITA_THRESHOLD = 3000
export const VITA_MIN_REMAINING = 1

// Спочатку враховуємо оплачені упаковки з цього ж замовлення.
export function qualifiesForVita(total: number, stock: number, buying = 0) {
  return total >= VITA_THRESHOLD && stock - buying > VITA_MIN_REMAINING
}
