import { sql } from '@vercel/postgres'
import { maskNames, maskPlan, swapPrice, type MaskOption, type MaskLine } from './setMasks'

export async function maskOptions():Promise<MaskOption[]> {
  const ids = JSON.stringify(Array.from(maskNames.keys()))
  const {rows} = await sql`SELECT id,image_url,stock_quantity FROM products
    WHERE id IN (SELECT jsonb_array_elements_text(${ids}::jsonb))
    AND sale_price = ${swapPrice} AND stock_quantity > 0 AND is_active = 1 AND COALESCE(coming_soon,0)=0`
  return rows.map(p=>({id:p.id, image:p.image_url, stock:Number(p.stock_quantity)}))
}

export function enoughMasks(options:MaskOption[], others:MaskLine[], reserved:string[], quantity:number) {
  const stock = new Map(options.map(o=>[o.id,o.stock]))
  for (const item of others) {
    const extra = maskPlan(item.product_id,item.mask_choices)?.reserve || []
    for (const k of [item.product_id, ...extra]) stock.set(k,(stock.get(k)||0)-item.quantity)
  }
  for (const k of reserved) {
    const n = (stock.get(k)||0)-quantity
    if (n<0) return false
    stock.set(k,n)
  }
  return true
}
