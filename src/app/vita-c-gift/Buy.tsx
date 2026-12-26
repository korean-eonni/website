'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useCart } from '@/contexts/CartContext'

export default function Buy({ id }: { id: string }) {
  const { items, addToCart, loading } = useCart()
  const [busy, setBusy] = useState(false)
  const style = 'rounded-xl bg-[#4348AE] text-white text-center font-semibold text-sm py-3 disabled:opacity-60'
  if (items.some(line => line.product_id === id)) {
    return <Link href="/cart" className={style}>У кошику →</Link>
  }
  return <button className={style} disabled={busy || loading} onClick={async () => {
    setBusy(true)
    try { await addToCart(id) } finally { setBusy(false) }
  }}>{busy ? 'Додаємо…' : 'Додати в кошик'}</button>
}
