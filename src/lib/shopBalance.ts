export type Period = {
  key: string
  dates: string
  paid: number
  revenue: number
  costs: number
  missing: number
  tagged: number
}

export function shopBalance(period: Period, google: number | null, meta: number | null, extra: number | null) {
  const cents = (n: number) => Math.round(n * 100)
  const gross = period.missing ? null : cents(period.revenue) - cents(period.costs)
  const spend = google == null || meta == null ? null : cents(google) + cents(meta)
  const remaining = gross == null || spend == null ? null : gross - spend
  return {
    margin: gross == null ? null : gross / 100,
    perOrder: gross == null || !period.paid ? null : Math.round(gross / period.paid) / 100,
    spend: spend == null ? null : spend / 100,
    afterAds: remaining == null ? null : remaining / 100,
    balance: remaining == null || extra == null ? null : (remaining - cents(extra)) / 100,
  }
}
