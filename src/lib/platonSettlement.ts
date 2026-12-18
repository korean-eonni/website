// Only the matching order in a successful GET_TRANS_STATUS_BY_ORDER response.
// The status API may omit currency. Store transactions are initiated in UAH.
export function sameAmount(amount: unknown, total: number) {
  return /^\d+(?:\.\d{1,2})?$/.test(String(amount)) && total > 0 && Number(amount) === total
}

export function settledPayment(response: unknown, id: string, total: number) {
  const payload = response as Record<string,unknown>
  if (!payload || payload.result !== 'SUCCESS' || !Array.isArray(payload.orders)) return false
  if (payload.action && payload.action !== 'GET_TRANS_STATUS_BY_ORDER') return false
  if (payload.currency && payload.currency !== 'UAH') return false
  const rows = payload.orders.filter(row => String(row?.order_id).split(':')[0].trim() === id)
  if (rows.some(row => /REFUND|REVERSE|CHARGEBACK|VOID|CANCEL/.test(row.status))) return false
  return rows.some(row => row.status === 'SETTLED' && sameAmount(row.amount,total)
    && (row.currency == null || row.currency === 'UAH'))
}
