export type Tracking = {
  Number: string; StatusCode: string; Status: string; RedeliverySum?: string
  PhoneRecipient?: string; PhoneSender?: string; DateCreated?: string
  AfterpaymentOnGoodsCost?: string; Redelivery?: string
}

export function events(t: Tracking, total: number) {
  const code = Number(t.StatusCode)
  const received = [9, 10, 11].includes(code)
  const accepted = received || [4, 5, 6, 7, 8, 41, 101].includes(code)
  const amount = Number(t.RedeliverySum)
  const collected = [10, 11].includes(code) && amount > 0 &&
    Math.round(amount * 100) === Math.round(total * 100)
  return { accepted, received, collected, returned: [2, 102, 103, 108].includes(code) }
}

export function parcel(weight: number, width: number, length: number, height: number, locker: boolean) {
  if (![weight,width,length,height].every(v => Number.isFinite(v) && v > 0) ||
    weight > 30 || Math.max(width,length,height) > 120 ||
    (locker && (weight > 20 || width > 40 || length > 60 || height > 30))) return null
  return { weight: String(weight), volumetricWidth: String(width), volumetricLength: String(length),
    volumetricHeight: String(height), volumetricVolume: String(width * length * height / 1000000) }
}
