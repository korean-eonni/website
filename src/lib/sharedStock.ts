import {sql} from '@vercel/postgres'
import recipes from './boxRecipes.json'
import {defaultMasks, maskPlan, type MaskLine} from './setMasks'

export type Parts = Record<string,number>
const catalog:Record<string,Parts> = recipes

export function boxParts(id:string, masks?:unknown):Parts | null {
  if (!Object.hasOwn(catalog,id)) return null
  const parts = {...catalog[id]}
  if (masks && Array.isArray(masks) && maskPlan(id,masks)) {
    for (const key of defaultMasks(id)) delete parts[key]
    for (const key of masks) parts[key]=(parts[key]||0)+1
  }
  return parts
}

type Stock = {id:string;stock_quantity:number;pack_size:number;open_units:number;coming_soon:number;is_active:number;name:string}
export function neededStock(lines:MaskLine[]) {
  const demand=new Map<string,{packs:number;units:number}>()
  for(const line of lines) {
    const parts=boxParts(line.product_id,line.mask_choices)
    for(const [key,n] of Object.entries(parts || {[line.product_id]:1})){
      const v=demand.get(key)||{packs:0,units:0}
      if(parts) v.units+=n*line.quantity
      else v.packs+=line.quantity
      demand.set(key,v)
    }
  }
  return demand
}
export function shortage(lines:MaskLine[], stocks:Stock[]) {
  const byId=new Map(stocks.map(row=>[row.id,row]))
  for(const [id,{packs,units}] of Array.from(neededStock(lines))) {
    const p=byId.get(id)
    const count=Number(p?.stock_quantity||0)
    if (!p || !p.is_active || packs>count || (p.coming_soon && count>0) ||
        (count-packs)*p.pack_size+p.open_units<units) {
      const label=id==='torriden-solid-in-ceramide-lip-essence-е-123'?'Torriden Solid-In для губ':p?.name?.split(',').slice(0,2).join(',') || 'товару'
      return 'У наборах та окремо враховуємо спільний запас. Недостатньо '+label+'. Зменш кількість наборів або окремих товарів.'
    }
  }
  return null
}
export async function cartShortage(lines:MaskLine[]) {
  const boxes=lines.filter(l=>Object.hasOwn(catalog,l.product_id))
  if(!boxes.length) return null
  const keys=Array.from(neededStock(lines).keys())
  const {rows}=await sql`SELECT id,stock_quantity,pack_size,open_units,coming_soon,is_active,name,kit_recipe IS NOT NULL AS kit
    FROM products WHERE id IN (SELECT jsonb_array_elements_text(${JSON.stringify([...keys,...boxes.map(l=>l.product_id)])}::jsonb))`
  if(!rows.some(r=>r.kit)) return null
  return shortage(lines,rows as Stock[])
}
