'use client'

import { useEffect, useRef, useState } from 'react'
import { useCart, type CartItem } from '@/contexts/CartContext'
import { availableOptions, defaultMasks, maskNames, maskPlan, type MaskOption } from '@/lib/setMasks'
import { isPurchasable } from '@/lib/stock'

export function MaskSummary({item}:{item:CartItem}) {
  if (!item.mask_choices || !maskPlan(item.product_id,item.mask_choices)?.changes.length) return null
  return <p className="text-[13px] leading-[18px] text-[#36388d] mt-1 break-words">
    <strong>{item.quantity > 1 ? 'У кожному наборі' : 'Твій вибір'}:</strong>{' '}
    {item.mask_choices.map(id=>maskNames.get(id)).join(', ')}
  </p>
}

export function SetMasks({item}:{item:CartItem}) {
  const [open,setOpen] = useState(false)
  if (!defaultMasks(item.product_id).length || !isPurchasable(item.product || {})) return null
  return <>
    <MaskSummary item={item}/>
    <button type="button" onClick={()=>setOpen(true)}
      className="my-1 inline-flex self-start items-center justify-center gap-1.5 min-h-[36px] text-[13px] leading-4 font-semibold rounded-full px-3 py-2 text-[#383c9d] bg-[#eeedff] border border-[#d3d1f8] hover:bg-[#e1e0ff]">
      <svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M2 6h15l-4-4m5 12H3l4 4"/></svg>
      Поміняти маску
    </button>
    {open && <Picker item={item} close={()=>setOpen(false)}/>}
  </>
}

function Picker({item,close}:{item:CartItem;close:()=>void}) {
  const {items,saveMasks} = useCart()
  const ref = useRef<HTMLDialogElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const base = defaultMasks(item.product_id)
  const initial = item.mask_choices || base
  const [draft,setDraft] = useState(initial)
  const [slot,setSlot] = useState(0)
  const [options,setOptions] = useState<MaskOption[]>([])
  const [busy,setBusy] = useState(false)
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  const [reload,setReload] = useState(0)
  const changed = draft.some((key,i)=>key!==initial[i])
  const available = availableOptions(options,items.filter(it=>it.id!==item.id),item,draft,slot)
  useEffect(()=>{
    const d = ref.current!
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    d.showModal()
    return ()=>{ d.close(); document.body.style.overflow = overflow }
  },[])
  useEffect(()=>{
    const ctrl = new AbortController()
    setLoading(true)
    fetch('/api/set-masks',{cache:'no-store',signal:ctrl.signal}).then(async r=>{
      if (!r.ok) throw new Error()
      setOptions(await r.json())
    }).catch(()=>{if(!ctrl.signal.aborted) setError('Не вдалося завантажити маски.')})
      .finally(()=>{if(!ctrl.signal.aborted) setLoading(false)})
    return ()=>ctrl.abort()
  },[reload])
  function choose(id:string) {
    setDraft(prev=>prev.map((key,i)=>i===slot ? id : key))
    setError('')
    list.current?.scrollTo(0,0)
  }
  async function save() {
    if (busy) return
    if (!changed) return close()
    setBusy(true)
    try {
      await saveMasks(item,draft)
      close()
    } catch(e) {
      setError(e instanceof Error && /[а-яії]/i.test(e.message) ? e.message : 'Не вдалося зберегти вибір. Спробуйте ще раз.')
      setBusy(false)
      setReload(n=>n+1)
    }
  }
  return <dialog ref={ref} data-lenis-prevent aria-label="Поміняти маску" onCancel={e=>{e.preventDefault();if(!busy) close()}}
    onClick={e=>{if(e.target===e.currentTarget && !busy) close()}}
    className="m-auto rounded-[24px] p-0 w-[min(460px,94vw)] max-w-none max-h-none bg-white text-[#191944] shadow-xl backdrop:bg-[#12133b]/50 font-gilroy">
    <div className="flex flex-col max-h-[90dvh] text-left whitespace-normal">
      <div className="px-5 pt-4 pb-3 border-b border-[#eaeaf4]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[20px] leading-6 font-semibold">Поміняти маску</h2>
          <button type="button" disabled={busy} onClick={close} aria-label="Закрити" className="w-10 h-10 text-[26px] rounded-full bg-[#f4f4fa]">×</button>
        </div>
        <p className="text-[14px] leading-5 text-[#555772] mt-1">Ціна набору не зміниться.{item.quantity>1 && ' Вибір діє для всіх однакових наборів.'}</p>
        {base.length>1 && <label className="block mt-3 text-[14px] font-medium">Яку маску замінити?
          <select value={slot} disabled={busy} onChange={e=>{setSlot(Number(e.target.value));list.current?.scrollTo(0,0)}}
            className="block w-full border border-[#b2b5ea] bg-[#f7f7ff] rounded-xl mt-1 p-2 h-11 text-[16px]">
            {draft.map((v,i)=><option value={i} key={i}>{i+1}. {maskNames.get(v)}{base[i]!==v?' ✓':''}</option>)}
          </select>
        </label>}
      </div>
      <div ref={list} className="px-4 py-3 overflow-y-auto overscroll-contain min-h-0" aria-busy={loading}>
        <div className="text-[14px] bg-[#f0efff] rounded-xl px-3 py-2 text-[#35368e]" aria-live="polite">
          <span className="font-semibold">Обрано · </span>{maskNames.get(draft[slot])}
          {draft[slot]!==base[slot] && <button type="button" className="block underline py-1 text-left" disabled={busy} onClick={()=>choose(base[slot])}>Повернути {maskNames.get(base[slot])}</button>}
        </div>
        <p className="mt-3 px-2 mb-1 text-[14px] text-[#555772]">На яку замінити?</p>
        {loading ? <p className="p-3 text-sm">Перевіряємо наявність…</p> :
          available.map(o=><button key={o.id} type="button" disabled={busy} onClick={()=>choose(o.id)}
            className="flex w-full gap-3 p-2 text-left items-center border-b border-[#eaeaf4] hover:bg-[#f4faff] text-[15px] font-medium leading-5">
            {o.image && <img src={o.image} width={50} height={56} className="w-[50px] h-[56px] object-contain shrink-0" alt=""/>}
            <span className="flex-1">{maskNames.get(o.id)}</span><span aria-hidden="true" className="text-xl text-[#4348ae]">›</span>
          </button>)}
        {!loading && !available.length && !error && <p className="p-2 text-sm">Інших масок зараз немає в наявності.</p>}
      </div>
      <div className="px-5 py-3 border-t border-[#eaeaf4]">
        {error && <div role="alert" className="text-sm text-[#972044] mb-2">{error} <button type="button" className="underline" onClick={()=>{setError('');setReload(n=>n+1)}}>Оновити</button></div>}
        {draft.some((id,i)=>id!==base[i]) && <button type="button" disabled={busy} onClick={()=>{setDraft(base);setError('')}} className="text-sm text-[#4348AE] underline pb-2">Повернути початковий склад</button>}
        <button type="button" disabled={busy} onClick={save} className="w-full py-3 text-[16px] bg-[#4348ae] rounded-xl text-white font-semibold disabled:opacity-50">{busy?'Зберігаємо…':changed?'Зберегти вибір':'Готово'}</button>
      </div>
    </div>
  </dialog>
}
