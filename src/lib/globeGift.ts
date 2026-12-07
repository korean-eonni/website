/**
 * «Новорічна сніжна куля» — гра з подарунком.
 *
 * Покупець трусить кулю 3 рази, отримує передбачення і 3 тканинні маски, з яких
 * обирає одну. Обрана маска додається до БУДЬ-ЯКОГО замовлення як рядок 0 ₴.
 * Одна гра = одне замовлення: після оформлення замовлення кулю можна трусити знову.
 *
 * Вибір зберігається в localStorage (GLOBE_GIFT_KEY); сервер довіряє лише id з
 * переліку нижче і додає не більше одного подарунка. Залишок масок не резервується
 * (як і в інших подарунків) — подарунок ніколи не блокує замовлення.
 */
export const GLOBE_ENABLED = true

export const GLOBE_GIFT_KEY = 'eonni_globe_gift'

export type GlobeGift = {
  productId: string
  name: string
  short: string
  /** Вирізана картинка маски (прозорий фон) для кулі та кошика. */
  image: string
}

export const GLOBE_GIFTS: GlobeGift[] = [
  {
    productId: 'medicube-red-centella-mask-заспокійлива--90',
    name: 'Medicube Red Centella Mask',
    short: 'Заспокійлива маска',
    image: '/snow-globe/mask1.png',
  },
  {
    productId: 'medicube-collagen-lifting-mask-тканинна--26',
    name: 'Medicube Collagen Lifting Mask',
    short: 'Маска для пружності',
    image: '/snow-globe/mask2.png',
  },
  {
    productId: 'medicube-zero-pore-cooling-mask-зеро-пор-19',
    name: 'Medicube Zero Pore Cooling Mask',
    short: 'Маска для звуження пор',
    image: '/snow-globe/mask3.png',
  },
  {
    productId: 'medicube-pdrn-pink-vita-coating-mask-тка-91',
    name: 'Medicube PDRN Pink Vita Coating Mask',
    short: 'Маска для зволоження',
    image: '/snow-globe/mask4.png',
  },
]

export function globeGiftById(id: unknown): GlobeGift | null {
  if (!GLOBE_ENABLED || typeof id !== 'string') return null
  return GLOBE_GIFTS.find((g) => g.productId === id) ?? null
}
