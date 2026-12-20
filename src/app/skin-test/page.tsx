'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import Footer from '@/components/layout/Footer'
import { useCart } from '@/contexts/CartContext'
import { saveSkinPromo, useSkinPromo } from '@/lib/useSkinPromo'
import { skinPlans, skinTestPricing, type SkinCode } from '@/lib/skinTestPricing'

const amount = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 2 })
const uah = (price: number) => amount.format(price) + ' ₴'

// ─────────────────────────────────────────────────────────────────────────────
// Skin-type quiz (original content). Evaluates 4 independent axes:
//   1) Oily ↔ Dry   2) Sensitive ↔ Resistant   3) Pigmentation   4) Ageing
// plus gender (tailors a couple of questions + tips) and a primary concern.
// Result → multi-dimensional profile + a full routine outline (cleanser → toner →
// serum → cream → SPF + weekly care) and a CTA into the catalog's concern filter.
// Designed so a curated "full routine per type" can later be attached per profile.
// ─────────────────────────────────────────────────────────────────────────────

type SkinType = 'dry' | 'normal' | 'combination' | 'oily'
type Gender = 'female' | 'male' | 'na'
type Concern =
  | 'acne' | 'dry-skin' | 'sensitive' | 'oily-skin'
  | 'anti-aging' | 'pigmentation' | 'hydration' | 'pores'

type Weights = {
  oil?: Partial<Record<SkinType, number>>
  sensitive?: number
  pigment?: number
  aging?: number
  dehydrated?: boolean
  allergy?: boolean
  pregnant?: boolean
  concern?: Concern
}

type Question = { id: string; text: string; multi?: boolean; options: { label: string; w: Weights }[] }

/** «19 питань» (або «18–19 питань», якщо для різної статі кількість різна). */
// ── Лічильник для адмінки (13.12.2026): початок, результат, «додати весь догляд» ──
const RUN_KEY = 'eonni_skintest_run'
function newRunId(): string {
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  try { sessionStorage.setItem(RUN_KEY, id) } catch { /* ignore */ }
  return id
}
function currentRunId(): string {
  try {
    const id = sessionStorage.getItem(RUN_KEY)
    if (id) return id
  } catch { /* ignore */ }
  return newRunId()
}
function trackSkinTest(kind: 'start' | 'complete' | 'add_all', extra: { skinType?: string; gender?: string | null } = {}) {
  try {
    const body = JSON.stringify({ runId: kind === 'start' ? newRunId() : currentRunId(), kind, ...extra })
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/skin-test/event', new Blob([body], { type: 'application/json' }))
    } else {
      void fetch('/api/skin-test/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true })
    }
  } catch { /* лічильник не повинен заважати тесту */ }
}

function questionCountLabel(): string {
  const counts = (['female', 'male', 'na'] as Gender[]).map((g) => buildQuestions(g).length)
  const min = Math.min(...counts), max = Math.max(...counts)
  const word = (n: number) => {
    const m10 = n % 10, m100 = n % 100
    return m10 === 1 && m100 !== 11 ? 'питання' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'питання' : 'питань'
  }
  return min === max ? `${max} ${word(max)}` : `${min}–${max} ${word(max)}`
}

function buildQuestions(gender: Gender): Question[] {
  const breakoutCycleOption =
    gender === 'female'
      ? { label: 'Інколи, переважно перед менструацією', w: { oil: { combination: 1 }, sensitive: 0 } as Weights }
      : { label: 'Інколи, переважно в Т-зоні', w: { oil: { combination: 1 } } as Weights }

  const base: Question[] = [
    // ── Axis 1: Oily ↔ Dry ──────────────────────────────────────────────
    {
      id: 'after-wash',
      text: 'Як почувається шкіра через 2–3 години після вмивання (без засобів)?',
      options: [
        { label: 'Стягнута, місцями лущиться', w: { oil: { dry: 3 } } },
        { label: 'Комфортно, рівно', w: { oil: { normal: 3 } } },
        { label: 'Блищить лоб і ніс, щоки нормальні/сухі', w: { oil: { combination: 3 } } },
        { label: 'Блищить по всьому обличчю', w: { oil: { oily: 3 } } },
      ],
    },
    {
      id: 'shine',
      text: 'Жирний блиск протягом дня:',
      options: [
        { label: 'Майже немає', w: { oil: { dry: 2, normal: 1 } } },
        { label: 'Лише в Т-зоні', w: { oil: { combination: 3 } } },
        { label: 'По всьому обличчю вже до обіду', w: { oil: { oily: 3 } } },
        { label: 'Зʼявляється ближче до вечора', w: { oil: { normal: 2 } } },
      ],
    },
    {
      id: 'makeup',
      multi: true,
      text: 'Як тримається тон / макіяж до вечора (або як виглядає шкіра вдень)?',
      options: [
        { label: 'Матово, рівно', w: { oil: { normal: 2, dry: 1 } } },
        { label: '«Пливе» у Т-зоні', w: { oil: { combination: 2 } } },
        { label: 'Швидко жирніє по всьому обличчю', w: { oil: { oily: 2 } } },
        { label: 'Підкреслює сухість і лущення', w: { oil: { dry: 2 } } },
      ],
    },
    {
      id: 'touch',
      text: 'Шкіра на дотик:',
      options: [
        { label: 'Тонка, подекуди шорстка/суха', w: { oil: { dry: 2 } } },
        { label: 'Гладка, рівна', w: { oil: { normal: 2 } } },
        { label: 'Щільна, з жирним блиском', w: { oil: { oily: 2 } } },
      ],
    },
    {
      id: 'pores',
      text: 'Пори:',
      options: [
        { label: 'Майже непомітні', w: { oil: { dry: 2, normal: 1 } } },
        { label: 'Помітні в Т-зоні', w: { oil: { combination: 2 }, concern: 'pores' } },
        { label: 'Розширені на більшій частині обличчя', w: { oil: { oily: 2 }, concern: 'pores' } },
      ],
    },
    // ── Axis 2: Sensitive ↔ Resistant ───────────────────────────────────
    {
      id: 'actives',
      text: 'Реакція на нові засоби чи активи (кислоти, ретинол):',
      options: [
        { label: 'Спокійно, шкіра стійка', w: {} },
        { label: 'Інколи поколює або червоніє', w: { sensitive: 2 } },
        { label: 'Часто подразнення, печіння', w: { sensitive: 3, concern: 'sensitive' } },
      ],
    },
    {
      id: 'weather',
      text: 'Реакція на мороз, вітер, спеку:',
      options: [
        { label: 'Майже не реагує', w: {} },
        { label: 'Сухість, стягнутість', w: { oil: { dry: 1 }, sensitive: 1 } },
        { label: 'Почервоніння, печіння', w: { sensitive: 2 } },
      ],
    },
    {
      id: 'redness',
      text: 'Почервоніння, судинні сіточки (купероз):',
      options: [
        { label: 'Немає', w: {} },
        { label: 'Інколи червоніє', w: { sensitive: 1 } },
        { label: 'Так, помітні почервоніння/судини', w: { sensitive: 2, concern: 'sensitive' } },
      ],
    },
    {
      id: 'allergy',
      multi: true,
      text: 'Чи є алергія або непереносимість косметичних компонентів?',
      options: [
        { label: 'Ні', w: {} },
        { label: 'Так, на ароматизатори / віддушки', w: { sensitive: 1, allergy: true } },
        { label: 'Так, на ефірні олії або певні екстракти', w: { sensitive: 1, allergy: true } },
        { label: 'Так, інше / точно не знаю', w: { sensitive: 1, allergy: true } },
      ],
    },
    // ── Safety context: чи можна рекомендувати ретиноїди ────────────────
    ...(gender !== 'male'
      ? ([
          {
            id: 'pregnancy',
            text: 'Чи є зараз вагітність або грудне вигодовування?',
            options: [
              { label: 'Ні', w: {} },
              { label: 'Так', w: { pregnant: true } },
              { label: 'Волію не вказувати', w: {} },
            ],
          },
        ] as Question[])
      : []),
    // ── Axis 3: Pigmentation ────────────────────────────────────────────
    {
      id: 'spots',
      text: 'Чи легко зʼявляються темні плями або сліди постакне?',
      options: [
        { label: 'Майже не зʼявляються', w: {} },
        { label: 'Інколи', w: { pigment: 1 } },
        { label: 'Так, легко й надовго', w: { pigment: 2, concern: 'pigmentation' } },
      ],
    },
    {
      id: 'sun',
      text: 'Як шкіра реагує на сонце?',
      options: [
        { label: 'Рівна засмага, без плям', w: {} },
        { label: 'Швидко зʼявляються веснянки/плями', w: { pigment: 2 } },
        { label: 'Згораю, потім лишаються плями', w: { pigment: 2, sensitive: 1 } },
      ],
    },
    {
      id: 'tone',
      text: 'Тон обличчя:',
      options: [
        { label: 'Рівний', w: {} },
        { label: 'Є ділянки потемніння або почервоніння', w: { pigment: 1 } },
        { label: 'Виражена пігментація / постакне', w: { pigment: 2, concern: 'pigmentation' } },
      ],
    },
    // ── Axis 4: Ageing ──────────────────────────────────────────────────
    {
      id: 'age',
      text: 'Ваш вік:',
      options: [
        { label: 'До 25', w: {} },
        { label: '25–35', w: { aging: 1 } },
        { label: '35–45', w: { aging: 2, concern: 'anti-aging' } },
        { label: '45+', w: { aging: 3, concern: 'anti-aging' } },
      ],
    },
    {
      id: 'wrinkles',
      text: 'Мімічні зморшки (лоб, навколо очей):',
      options: [
        { label: 'Немає', w: {} },
        { label: 'Ледь помітні', w: { aging: 1 } },
        { label: 'Виражені', w: { aging: 2, concern: 'anti-aging' } },
      ],
    },
    {
      id: 'firmness',
      text: 'Пружність та овал обличчя:',
      options: [
        { label: 'Пружна, чіткий овал', w: {} },
        { label: 'Починає втрачати тонус', w: { aging: 1 } },
        { label: 'Помітна вʼялість', w: { aging: 2, concern: 'anti-aging' } },
      ],
    },
    // ── Hydration / concerns / context ──────────────────────────────────
    {
      id: 'dehydration',
      text: 'Чи буває стягнутість/тьмяність навіть коли шкіра жирна?',
      options: [
        { label: 'Так — ознака зневоднення', w: { dehydrated: true, concern: 'hydration' } },
        { label: 'Ні', w: {} },
      ],
    },
    {
      id: 'breakouts',
      text: 'Висипання та чорні цятки:',
      options: [
        { label: 'Майже не буває', w: { oil: { normal: 1, dry: 1 } } },
        breakoutCycleOption,
        { label: 'Часто, із запаленнями', w: { oil: { oily: 2 }, concern: 'acne' } },
      ],
    },
    {
      id: 'concern',
      multi: true,
      text: 'Що турбує найбільше? (можна обрати кілька)',
      options: [
        { label: 'Сухість, зневоднення, тьмяність', w: { concern: 'hydration' } },
        { label: 'Акне, висипання, жирність', w: { concern: 'acne' } },
        { label: 'Пігментація, постакне, нерівний тон', w: { concern: 'pigmentation' } },
        { label: 'Зморшки, втрата пружності', w: { concern: 'anti-aging' } },
        { label: 'Почервоніння, чутливість', w: { concern: 'sensitive' } },
        { label: 'Розширені пори, чорні цятки', w: { concern: 'pores' } },
      ],
    },
  ]

  return base
}

const TYPE_INFO: Record<SkinType, { label: string; emoji: string; desc: string }> = {
  dry: { label: 'Суха', emoji: '🏜️', desc: 'Бракує себуму та вологи: стягнутість, лущення, тьмяність, рання поява зморщок.' },
  normal: { label: 'Нормальна', emoji: '🌿', desc: 'Збалансована шкіра: помірний себум, рівний тон, пори майже непомітні.' },
  combination: { label: 'Комбінована', emoji: '🔀', desc: 'Жирна Т-зона та нормальні/сухі щоки — потрібен баланс себоконтролю та зволоження.' },
  oily: { label: 'Жирна', emoji: '💧', desc: 'Активний себум, блиск, розширені пори, схильність до чорних цяток і висипань.' },
}

const CONCERN_LABEL: Record<Concern, string> = {
  acne: 'Акне та висипання', 'dry-skin': 'Суха шкіра', sensitive: 'Чутлива шкіра',
  'oily-skin': 'Жирна шкіра', 'anti-aging': 'Антивікова', pigmentation: 'Пігментація',
  hydration: 'Зволоження', pores: 'Розширені пори',
}

const SKINTEST_STORAGE_KEY = 'eonni_skintest_progress'

type Rec = {
  slotKey: string
  slotLabel: string
  id: string
  name: string
  brand: string | null
  subcategory: string | null
  image: string | null
  price: number | null
  originalPrice: number | null
  eligible?: boolean
  discount: number | null
  blurb: string
}

// Short "role" line per routine slot — what this step does in the routine.
const SLOT_ROLE: Record<string, string> = {
  cleanser: 'Делікатно очищує шкіру від забруднень і себуму, готує до догляду.',
  toner: 'Відновлює pH, додатково зволожує та підсилює дію наступних засобів.',
  pads: 'Кислотні педи мʼяко відлущують і очищують пори між основними кроками.',
  exfoliation: 'Відлущує мертві клітини, вирівнює рельєф і повертає сяйво — 1–2 рази на тиждень.',
  serum: 'Концентрований активний догляд під вашу головну потребу.',
  eye: 'Тонша шкіра навколо очей потребує окремого зволоження та догляду.',
  cream: 'Зволожує, живить і запечатує вологу, зміцнює захисний барʼєр.',
  spf: 'Захищає від UV, фотостаріння та появи пігментації — щоранку.',
  mask: 'Інтенсивний бустер 1–2 рази на тиждень для швидкого ефекту.',
  lips: 'Живить і захищає ніжну шкіру губ від сухості.',
  top: 'Наш фаворит саме під вашу головну потребу.',
}

// Per-concern "pain → how the set solves it → when" — used to build an
// individualised result instead of generic "skin will be healthier" copy.
const CONCERN_OUTCOME: Record<Concern, { title: string; text: string; when: string }> = {
  hydration: {
    title: 'Зневоднення, стягнутість і тьмяність',
    text: 'Гіалуронова кислота в тонері та сироватці + насичений крем утримують вологу в шкірі: зникає відчуття стягнутості, повертається пружність і природне сяйво.',
    when: '1–2 тижні',
  },
  'dry-skin': {
    title: 'Сухість і лущення',
    text: 'Цераміди та живильні олії в кремі відновлюють захисний барʼєр, прибирають лущення й шорсткість, шкіра стає мʼякою та комфортною.',
    when: '2–4 тижні',
  },
  acne: {
    title: 'Висипання, чорні цятки та запалення',
    text: 'BHA/саліцилова кислота й ніацинамід очищують пори зсередини та регулюють себум — нових висипань стає менше, запалення підсихають, шкіра чистішає.',
    when: 'менше висипань уже за 2–4 тижні',
  },
  'oily-skin': {
    title: 'Жирний блиск і надлишок себуму',
    text: 'Себорегулювальні компоненти й ніацинамід знижують вироблення шкірного сала — обличчя значно дольше лишається матовим без пересушування.',
    when: '2–4 тижні',
  },
  pores: {
    title: 'Розширені пори',
    text: 'Кислоти (BHA/PHA) та звужувальні активи очищують пори від забруднень і візуально їх звужують, вирівнюючи рельєф шкіри.',
    when: '4–8 тижнів',
  },
  sensitive: {
    title: 'Почервоніння, чутливість і подразнення',
    text: 'Центела та пантенол заспокоюють шкіру, знижують реактивність і зміцнюють барʼєр — менше реакцій на засоби й погоду.',
    when: 'почервоніння менше вже за 1–2 тижні',
  },
  pigmentation: {
    title: 'Пігментація, постакне та нерівний тон',
    text: 'Вітамін C/ніацинамід у поєднанні з обовʼязковим щоденним SPF поступово освітлюють плями та сліди постакне й вирівнюють тон обличчя.',
    when: 'перші зміни — 4 тижні, виражено — 8–12',
  },
  'anti-aging': {
    title: 'Зморшки та втрата пружності',
    text: 'Ретиноїди та окремі пептиди підтримують процеси оновлення шкіри й допомагають покращити її пружність. Колаген у косметичних формулах переважно сприяє зволоженню та створенню захисної плівки.',
    when: 'пружність — 4–8 тижнів, зморшки — 8–12',
  },
}

// Picks the user's actual problems (significant concerns) and returns the matching
// pain→solution→timeframe items, ordered by how strong each need is.
function buildOutcome(cw: Record<Concern, number>): { concern: Concern; title: string; text: string; when: string }[] {
  const ranked = (Object.entries(cw) as [Concern, number][])
    .filter(([, v]) => v >= 3)
    .sort((a, b) => b[1] - a[1])
    .map(([c]) => c)
  let picks = ranked.slice(0, 5)
  if (picks.length === 0) {
    const top = (Object.entries(cw) as [Concern, number][]).sort((a, b) => b[1] - a[1])[0]
    picks = top ? [top[0]] : ['hydration']
  }
  return picks.map((c) => ({ concern: c, ...CONCERN_OUTCOME[c] }))
}

// Warm, empathetic intro per skin type — makes the reader feel understood and that
// the fix is simple. Shown above the personalised pain → solution cards.
const TYPE_INTRO: Record<SkinType, { hook: string; body: string }> = {
  dry: {
    hook: 'Стягнутість зранку, лущення до вечора — знайомо?',
    body: 'Ваша шкіра не «погана» — їй просто бракує вологи та ліпідів. І це вирішується простіше, ніж здається: ми вже зібрали засоби, які повертають комфорт, мʼякість і сяйво.',
  },
  normal: {
    hook: 'Вам пощастило — ваша шкіра збалансована.',
    body: 'Та щоб вона лишалася такою й не втрачала сяйва з роками, їй потрібна правильна підтримка. Ми підібрали лаконічний набір, який зберігає цей баланс.',
  },
  combination: {
    hook: 'Т-зона блищить, а щоки сохнуть — догодити обом наче нереально?',
    body: 'Насправді реально: різним зонам — різний акцент. Ми вже все підібрали, щоб вам не доводилося гадати й експериментувати.',
  },
  oily: {
    hook: 'Блиск уже до обіду, помітні пори, висипання — це втомлює.',
    body: 'І ми вас розуміємо. Головне: жирність не лікується пересушуванням — від нього лише гірше. Ми зібрали засоби, що мʼяко беруть себум під контроль, не травмуючи шкіру.',
  },
}

export default function SkinTestPage() {
  const { addToCart, items } = useCart()
  const [gender, setGender] = useState<Gender | null>(null)
  const [current, setCurrent] = useState(0)
  // Each answer is a list of selected option indices (single-choice = 1 element).
  const [answers, setAnswers] = useState<Record<number, number[]>>({})
  const [done, setDone] = useState(false)
  const [recs, setRecs] = useState<Rec[] | null>(null)
  const [recsLoading, setRecsLoading] = useState(false)
  const { promo, promoActive } = useSkinPromo()
  const [basicProof, setBasicProof] = useState<string>()
  const [addedAll, setAddedAll] = useState(false)
  const [addedId, setAddedId] = useState<string | null>(null)
  // Поки запит у дорозі — кнопка про це говорить і не приймає повторний клік.
  const [addingId, setAddingId] = useState<string | null>(null)
  const [addingAll, setAddingAll] = useState(false)
  // Пояснення, чому добірка змінилася: товар розібрали, поки покупець
  // читав результат тесту.
  const [swapNotice, setSwapNotice] = useState<string | null>(null)
  // Whether saved progress has been restored yet (avoids a flash of the start screen).
  const [restored, setRestored] = useState(false)

  // Restore in-progress (or finished) test from the previous visit, so leaving the
  // page and coming back resumes at the exact same step.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(SKINTEST_STORAGE_KEY)
      if (raw) {
        const s = JSON.parse(raw)
        if (s.gender) setGender(s.gender)
        if (s.answers && typeof s.answers === 'object') {
          // Migrate older single-number answers → arrays.
          const migrated: Record<number, number[]> = {}
          for (const k of Object.keys(s.answers)) {
            const v = (s.answers as Record<string, unknown>)[k]
            migrated[Number(k)] = Array.isArray(v) ? (v as number[]) : [v as number]
          }
          setAnswers(migrated)
        }
        if (typeof s.current === 'number') setCurrent(s.current)
        if (s.done) setDone(true)
      }
    } catch {
      /* ignore corrupted storage */
    }
    setRestored(true)
  }, [])

  // Persist progress on every change (once restored, so we don't clobber it on mount).
  useEffect(() => {
    if (!restored) return
    try {
      const empty = !gender && Object.keys(answers).length === 0 && !done
      if (empty) sessionStorage.removeItem(SKINTEST_STORAGE_KEY)
      else sessionStorage.setItem(SKINTEST_STORAGE_KEY, JSON.stringify({ gender, answers, current, done }))
    } catch {
      /* storage may be unavailable */
    }
  }, [restored, gender, answers, current, done])

  const questions = useMemo(() => (gender ? buildQuestions(gender) : []), [gender])
  const QUESTION_COUNT_LABEL = useMemo(() => questionCountLabel(), [])

  const result = useMemo(() => {
    if (!done || !gender) return null
    const oil: Record<SkinType, number> = { dry: 0, normal: 0, combination: 0, oily: 0 }
    let sensitive = 0, pigment = 0, aging = 0
    let dehydrated = false
    let allergy = false
    let pregnant = false
    // Weighted need vector — EVERY answer that implies a concern contributes here,
    // so the product matching reflects the whole answer set, not just one choice.
    const cw: Record<Concern, number> = {
      acne: 0, 'dry-skin': 0, sensitive: 0, 'oily-skin': 0,
      'anti-aging': 0, pigmentation: 0, hydration: 0, pores: 0,
    }

    questions.forEach((q, qi) => {
      const selected = answers[qi] || []
      // Track oily/dry signals within a single (multi-select) question to detect
      // combination skin, e.g. "shiny T-zone" + "dry/flaky" chosen together.
      let oilySignal = false
      let drySignal = false
      selected.forEach((oi) => {
        const opt = q.options[oi]
        if (!opt) return
        const w = opt.w
        if (w.oil) {
          for (const [t, v] of Object.entries(w.oil)) {
            oil[t as SkinType] += v as number
            if (t === 'oily') oilySignal = true
            if (t === 'dry') drySignal = true
          }
        }
        if (w.sensitive) sensitive += w.sensitive
        if (w.pigment) pigment += w.pigment
        if (w.aging) aging += w.aging
        if (w.dehydrated) dehydrated = true
        if (w.allergy) allergy = true
        if (w.pregnant) pregnant = true
        // The explicit "main concern" answer weighs most; every other concern hint adds too.
        if (w.concern) cw[w.concern] += q.id === 'concern' ? 5 : 2
      })
      // Mixed oily + dry within one question → strong combination signal.
      if (oilySignal && drySignal) oil.combination += 3
    })

    const type = (Object.entries(oil).sort((a, b) => b[1] - a[1])[0]?.[0] || 'normal') as SkinType
    const isSensitive = sensitive >= 3
    const isPigment = pigment >= 2
    const isAging = aging >= 2

    // Fold the axis scores into the need vector (magnitude-aware, not just booleans).
    cw.pigmentation += pigment * 1.5
    cw['anti-aging'] += aging * 1.5
    cw.sensitive += sensitive * 1.2
    if (dehydrated) cw.hydration += 3
    if (type === 'oily') { cw['oily-skin'] += 3; cw.pores += 1.5; cw.acne += 1 }
    else if (type === 'dry') { cw.hydration += 3; cw['dry-skin'] += 3 }
    else if (type === 'combination') { cw['oily-skin'] += 1.5; cw.hydration += 1.5; cw.pores += 1 }

    const top = Object.entries(cw).sort((a, b) => b[1] - a[1])[0]
    const concern = (top && top[1] > 0 ? top[0] : type === 'oily' ? 'oily-skin' : 'hydration') as Concern

    return {
      type, sensitive: isSensitive, pigment: isPigment, aging: isAging, dehydrated, allergy, pregnant,
      concern, concernWeights: cw,
      outcome: buildOutcome(cw),
    }
  }, [done, gender, questions, answers])

  // Добірка приходить із сервера, який уже відкидає недоступні товари
  // (is_active = 1, stock_quantity >= 1, coming_soon = 0). Виклик винесено
  // окремо, щоб повторити його, коли щось розібрали просто зараз — тоді
  // сервер підставить наступний за відповідністю доступний засіб.
  const loadRecs = useCallback(async () => {
    if (!result) return
    setRecsLoading(true)
    try {
      const res = await fetch('/api/skin-test/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: result.type, sensitive: result.sensitive, pigment: result.pigment,
          aging: result.aging, dehydrated: result.dehydrated, concern: result.concern,
          pregnant: result.pregnant,
          concernWeights: result.concernWeights,
        }),
      })
      const data = res.ok ? await res.json() : { products: [] }
      setBasicProof(data.basicProof || undefined)
      setRecs(data.products || [])
    } catch {
      setRecs([])
    } finally {
      setRecsLoading(false)
    }
  }, [result])

  // Тест щойно завершено (а не відновлено з пам'яті вкладки) — рахуємо результат.
  const justFinishedRef = useRef(false)
  useEffect(() => {
    if (!done || !result || !justFinishedRef.current) return
    justFinishedRef.current = false
    trackSkinTest('complete', { skinType: result.type, gender })
  }, [done, result, gender])

  // Fetch matched products once the profile is resolved.
  useEffect(() => {
    if (!done || !result) return
    setRecs(null)
    void loadRecs()
  }, [done, result, loadRecs])

  const [tier, setTier] = useState(2)
  const routine = recs || []
  const plans = skinPlans(routine)
  const codes: (SkinCode | null)[] = [null, basicProof ? 'SKINTEST5' : null, 'SKINTEST10']
  const offers = plans.map((plan, i) => skinTestPricing(plan, codes[i]))
  const selection = plans[tier]
  const offer = offers[tier]
  const hasOffer = offers[2].discount > 0
  const bundle = offer.discount > 0
  const percent = tier === 1 ? 5 : 10
  const inCart = (id: string) => items.some(item => item.product_id === id && Number(item.product?.sale_price) > 0)
  const active = bundle && promoActive && promo?.code === codes[tier] &&
    promo.ids.length === selection.length && selection.every(r => promo.ids.includes(r.id))
  const keepFull = tier === 1 && promoActive && promo?.code === 'SKINTEST10'
  const addAll = async () => {
    if (!recs || addingAll || active || keepFull) return
    setAddingAll(true)
    setSwapNotice(null)
    // Кожен товар додаємо по черзі й чекаємо на відповідь сервера: знижка
    // діє лише на всі засоби вибраного набору, тож достатньо однієї відмови, щоб набір
    // втратив сенс.
    const failed: string[] = []
    for (const r of selection) {
      if (inCart(r.id)) continue
      if (!(await addToCart(r.id, 1))) failed.push(r.name)
    }
    setAddingAll(false)

    if (failed.length > 0) {
      // Засіб розібрали, поки покупець читав результат. Мовчазна відмова
      // залишала неповний набір без знижки, тому пояснюємо і одразу
      // перепитуємо сервер — він підставить доступну заміну.
      setSwapNotice(
        failed.length === 1
          ? `«${failed[0]}» щойно закінчився — ми підібрали заміну. Перевірте оновлену добірку й додайте набір ще раз.`
          : 'Деякі засоби щойно закінчилися — ми підібрали заміну. Перевірте оновлену добірку й додайте набір ще раз.',
      )
      await loadRecs()
      return
    }
    const code = codes[tier]
    if (bundle && code) try {
      saveSkinPromo({ code, ids: selection.map(r => r.id), proof: tier === 1 ? basicProof : undefined })
    } catch {
      setSwapNotice('Засоби в кошику, але знижку не вдалося активувати. Дозвольте сайту зберігати дані й натисніть кнопку набору ще раз.')
      return
    }
    setAddedAll(true)
    if (bundle) trackSkinTest('add_all', { skinType: result?.type, gender })
    setTimeout(() => setAddedAll(false), 2500)
  }

  const addOne = async (id: string) => {
    setAddingId(id)
    setSwapNotice(null)
    const ok = await addToCart(id, 1)
    setAddingId(null)
    if (!ok) {
      // Так само: показуємо заміну замість порожньої відмови.
      setSwapNotice('Цього засобу вже немає — ми оновили добірку.')
      await loadRecs()
      return
    }
    setAddedId(id)
    setTimeout(() => setAddedId((v) => (v === id ? null : v)), 1500)
  }

  const answered = (answers[current]?.length ?? 0) > 0
  const pct = questions.length ? Math.round(((current + (answered ? 1 : 0)) / questions.length) * 100) : 0

  const goNext = () => {
    if (current < questions.length - 1) setCurrent((c) => c + 1)
    else {
      justFinishedRef.current = true
      setDone(true)
    }
  }

  // Single-choice: select + auto-advance. Multi-choice: toggle and wait for "Далі".
  const choose = (optIndex: number) => {
    const q = questions[current]
    if (q?.multi) {
      setAnswers((a) => {
        const cur = a[current] || []
        const next = cur.includes(optIndex) ? cur.filter((x) => x !== optIndex) : [...cur, optIndex]
        return { ...a, [current]: next }
      })
      return
    }
    setAnswers((a) => ({ ...a, [current]: [optIndex] }))
    setTimeout(goNext, 160)
  }

  const restart = () => {
    setGender(null); setAnswers({}); setCurrent(0); setDone(false)
    setRecs(null); setRecsLoading(false); setAddedAll(false); setAddedId(null); setTier(2); setSwapNotice(null)
  }

  const actionStyle = 'flex w-full items-center justify-center rounded-[14px] min-h-[50px] px-3 py-3 text-center text-[15px] font-semibold bg-[#4348AE] text-white hover:bg-[#373B8A] disabled:opacity-70'
  const bundleOffer = (
    <div className="rounded-[16px] border border-[#DAD4F8] bg-white p-4 sm:px-6 text-center">
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <span className="text-[26px] font-semibold text-[#A52057]">{uah(offer.total)}</span>
        <s className="text-[16px] text-[#686277]">{uah(offer.subtotal)}</s>
      </div>
      <p className="mb-3 text-[15px] font-semibold text-[#A52057]">Економія {uah(offer.discount)} · −{percent}% на позначені засоби</p>
      {active || keepFull ? (
        <Link href="/cart" className={actionStyle}>Перейти в кошик</Link>
      ) : (
        <button type="button" onClick={addAll} disabled={addingAll || !!addingId} className={actionStyle}>
          {addingAll ? 'Додаю…' : 'Додати весь набір зі знижкою'}
        </button>
      )}
      <p role="status" className="mt-2 text-[13px] leading-[18px] text-[#504B65]">
        {keepFull ? 'У кошику вже є повний набір. Знижки не сумуються.' :
          active ? `Набір додано. Залиште всі засоби в кошику. Автоматично застосуємо найвигіднішу знижку.` :
          `Щоб отримати −${percent}%, додайте набір цією кнопкою й залиште всі засоби в кошику.`}
      </p>
    </div>
  )

  const profileLabel = result
    ? [
        TYPE_INFO[result.type].label,
        result.sensitive ? 'чутлива' : null,
        result.dehydrated ? 'зневоднена' : null,
        result.pigment ? 'схильна до пігментації' : null,
        result.aging ? 'з ознаками старіння' : null,
      ].filter(Boolean).join(' · ')
    : ''

  return (
    <main className="min-h-screen bg-[#E2F9FF]">
      <section className="py-12 sm:py-16">
        <div className="max-w-[760px] mx-auto px-6">
          {/* Intro heading — only on the start screen (gender selection);
              it's redundant once the questions begin and on the result. */}
          {!done && !gender && (
            <>
              <p className="text-[14px] uppercase tracking-[0.2em] text-[#666] text-center">Тест</p>
              <h1 className="mt-3 text-center font-bebas uppercase text-black text-[44px] leading-[46px] sm:text-[64px] sm:leading-[64px]">
                Дізнайся свій тип шкіри
              </h1>
              <p className="mt-3 text-center font-gilroy text-[15px] text-[#666] max-w-[560px] mx-auto">
                Оцінюємо за 4 ознаками: жирність, чутливість, пігментація, ознаки старіння — і добираємо повний догляд.
              </p>
              {/* 13.12.2026: скільки питань і умова знижки — одразу, до початку тесту. */}
              <div className="mt-6 mx-auto max-w-[560px] grid gap-3 sm:grid-cols-2 text-left">
                <div className="rounded-[16px] bg-white/80 ring-1 ring-[#DCD3F7] px-4 py-3">
                  <p className="font-gilroy font-semibold text-[15px] text-black">{QUESTION_COUNT_LABEL} · близько 3 хвилин</p>
                  <p className="mt-1 font-gilroy text-[13px] leading-[19px] text-[#666]">Результат одразу після останнього питання, реєстрація не потрібна.</p>
                </div>
                <div className="rounded-[16px] bg-white/80 ring-1 ring-[#F6C9E2] px-4 py-3">
                  <p className="font-gilroy font-semibold text-[15px] text-[#E84A8A]">−5% на основний набір, −10% на повний</p>
                  <p className="mt-1 font-gilroy text-[13px] leading-[19px] text-[#666]">Після тесту натисніть «Додати весь набір зі знижкою» та залиште всі засоби в кошику. Акційні товари та товари з позначкою «Спеціальна ціна» не отримують додаткової знижки. Якщо це перше замовлення, застосуємо одну вигіднішу знижку.</p>
                </div>
              </div>
            </>
          )}

          {!restored && (
            <div className="mt-10 py-12 text-center text-[#666] font-gilroy">Завантаження…</div>
          )}

          {/* Step 0 — gender */}
          {restored && !gender && (
            <div className="mt-10 bg-white rounded-[24px] p-6 sm:p-10 shadow-[0_8px_28px_rgba(96,70,163,0.08)]">
              <h2 className="font-gilroy font-semibold text-[19px] sm:text-[22px] text-black mb-6 text-center">Спершу — ваша стать</h2>
              <div className="grid sm:grid-cols-3 gap-3">
                {([
                  { v: 'female', label: 'Жінка' },
                  { v: 'male', label: 'Чоловік' },
                  { v: 'na', label: 'Не вказувати' },
                ] as const).map((g) => (
                  <button
                    key={g.v}
                    type="button"
                    onClick={() => { setGender(g.v); trackSkinTest('start', { gender: g.v }) }}
                    className="h-[54px] rounded-[14px] border border-[#E5E5E5] hover:border-[#4348AE] hover:bg-[#F5F3FF] font-gilroy text-[16px] text-black transition-colors"
                  >
                    {g.label}
                  </button>
                ))}
              </div>
              <p className="mt-4 text-[13px] text-[#999] text-center">Це впливає лише на кілька питань і поради — тип шкіри визначають ваші відповіді.</p>
            </div>
          )}

          {/* Quiz */}
          {restored && gender && !done && questions[current] && (
            <div className="mt-10 bg-white rounded-[24px] p-6 sm:p-10 shadow-[0_8px_28px_rgba(96,70,163,0.08)]">
              <div className="flex items-center justify-between mb-2 text-[13px] text-[#666]">
                <span>Питання {current + 1} з {questions.length}</span>
                <span>{pct}%</span>
              </div>
              <div className="h-[6px] w-full bg-[#EEE] rounded-full overflow-hidden mb-7">
                <div className="h-full bg-[#4348AE] rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
              </div>

              <h2 className="font-gilroy font-semibold text-[19px] sm:text-[22px] leading-[26px] text-black mb-1">
                {questions[current].text}
              </h2>
              {questions[current].multi && (
                <p className="font-gilroy text-[13px] text-[#4348AE] mb-5">Можна обрати кілька варіантів</p>
              )}
              {!questions[current].multi && <div className="mb-6" />}

              <div className="space-y-3">
                {questions[current].options.map((opt, i) => {
                  const selected = (answers[current] || []).includes(i)
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => choose(i)}
                      className={`w-full text-left px-5 py-4 rounded-[14px] border font-gilroy text-[15px] sm:text-[16px] transition-colors ${
                        selected
                          ? 'border-[#4348AE] bg-[#F5F3FF] text-[#4348AE] font-semibold'
                          : 'border-[#E5E5E5] hover:border-[#4348AE] text-black'
                      }`}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>

              {questions[current].multi && (
                <button
                  type="button"
                  onClick={goNext}
                  disabled={!answered}
                  className={`mt-6 w-full h-[50px] rounded-[12px] font-semibold transition-colors ${
                    answered ? 'bg-[#4348AE] text-white hover:bg-[#373B8A]' : 'bg-[#E5E5E5] text-[#999] cursor-not-allowed'
                  }`}
                >
                  {current < questions.length - 1 ? 'Далі →' : 'Показати результат'}
                </button>
              )}

              <button
                type="button"
                onClick={() => (current > 0 ? setCurrent((c) => c - 1) : setGender(null))}
                className="mt-6 text-[14px] text-[#666] hover:text-black underline"
              >
                ← Назад
              </button>
            </div>
          )}

          {/* Result */}
          {restored && done && result && (
            <div className="mt-10 bg-white rounded-[24px] p-6 sm:p-10 shadow-[0_8px_28px_rgba(96,70,163,0.08)] text-center">
              <div className="text-[56px] leading-none mb-3">{TYPE_INFO[result.type].emoji}</div>
              <p className="text-[14px] uppercase tracking-[0.15em] text-[#4348AE] font-semibold">Ваш профіль шкіри</p>
              <h2 className="mt-2 font-bebas uppercase text-black text-[34px] leading-[38px] sm:text-[40px] sm:leading-[42px]">{profileLabel}</h2>
              <p className="mt-4 font-gilroy text-[16px] leading-[24px] text-[#444] max-w-[560px] mx-auto">{TYPE_INFO[result.type].desc}</p>

              {hasOffer && !recsLoading && (
                <a href="#routine" onClick={() => setTier(2)}
                  className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-[#FFE0EC] px-4 py-3 text-sm font-semibold text-[#94184B] hover:bg-[#FFD0E3]">
                  {offers[1].discount > 0 ? 'Основний −5% · Повний −10%' : '−10% на повний догляд'} <span aria-hidden="true">↓</span>
                </a>
              )}

              {result.allergy && (
                <div className="mt-6 text-left bg-[#FFF4F4] border border-[#F3C6C6] rounded-[14px] p-4 max-w-[640px] mx-auto">
                  <p className="font-gilroy text-[14px] leading-[20px] text-[#9B2C2C]">
                    ⚠️ Ви вказали алергію — обирайте гіпоалергенні засоби без віддушок та ефірних олій, уважно читайте склад і завжди робіть патч-тест (на згині ліктя) перед першим застосуванням.
                  </p>
                </div>
              )}

              {result.pregnant && (
                <div className="mt-4 text-left bg-[#FFF7ED] border border-[#F5D5A8] rounded-[14px] p-4 max-w-[640px] mx-auto">
                  <p className="font-gilroy text-[14px] leading-[20px] text-[#8A4B08]">
                    ⚠️ Ви вказали вагітність або грудне вигодовування. Засоби з ретиноїдами (ретинол, ретиналь, ретинілпальмітат) у цей період не застосовують без призначення лікаря — ми прибрали їх із вашої добірки. Перед введенням будь-яких активних засобів порадьтеся з лікарем.
                  </p>
                </div>
              )}

              {/* При вагітності ретиноїди з добірки прибрано — поради щодо них не показуємо (15.12.2026) */}
              {!result.pregnant && (result.aging || result.outcome.some((o) => o.concern === 'anti-aging')) && (
                <div className="mt-4 text-left bg-[#F5F3FF] border border-[#DCD4F5] rounded-[14px] p-4 sm:p-5 max-w-[640px] mx-auto">
                  <p className="font-gilroy font-bold text-[14px] leading-[20px] text-[#4348AE] mb-2">Якщо у вашому догляді є ретиноїди</p>
                  <ul className="font-gilroy text-[13.5px] leading-[20px] text-[#444] space-y-1.5 list-disc pl-4">
                    <li>Вводьте поступово: 1–2 рази на тиждень увечері, далі — орієнтуючись на реакцію шкіри.</li>
                    <li>Щоранку обовʼязково наносьте SPF — ретиноїди підвищують чутливість шкіри до сонця.</li>
                    <li>Не наносьте в один крок із кислотами (AHA/BHA) та чистим вітаміном C.</li>
                    <li>Не застосовуйте під час вагітності та грудного вигодовування, при загостренні розацеа чи екземи, на пошкодженому барʼєрі, а також якщо приймаєте ретиноїди всередину — спершу проконсультуйтеся з лікарем або косметологом.</li>
                  </ul>
                </div>
              )}

              {/* Individualised result — the user's actual pains and how the set solves them */}
              <div className="mt-10 text-left bg-gradient-to-br from-[#F4F1FE] via-white to-[#EAF7FB] border border-[#ECE6FA] rounded-[20px] p-5 sm:p-8">
                <div className="flex justify-center mb-5">
                  <h3 className="inline-block text-center font-gilroy font-bold uppercase tracking-wide text-[12.5px] sm:text-[14px] leading-[18px] text-white bg-gradient-to-r from-[#4842AB] to-[#9B6FD4] rounded-full px-5 py-2.5 shadow-[0_4px_14px_rgba(96,70,163,0.3)]">Знаємо, що турбує вашу шкіру — і чим зарадити</h3>
                </div>
                <p className="font-gilroy font-bold text-[19px] sm:text-[23px] leading-[27px] sm:leading-[31px] text-[#4348AE] mb-2.5 text-center">
                  {TYPE_INTRO[result.type].hook}
                </p>
                <p className="font-gilroy text-[15px] sm:text-[16px] leading-[24px] text-[#3A3A3A] mb-6 text-center max-w-[560px] mx-auto">
                  {TYPE_INTRO[result.type].body}
                  {result.sensitive ? ' І так — ми памʼятаємо, що ваша шкіра чутлива, тому в наборі лише делікатні, заспокійливі формули.' : ''}
                </p>
                <div className="grid sm:grid-cols-2 gap-3">
                  {result.outcome.map((o) => (
                    <div key={o.concern} className="bg-white rounded-[14px] border border-[#ECE8F6] border-l-[4px] border-l-[#9B6FD4] p-4 shadow-[0_2px_8px_rgba(96,70,163,0.06)] flex flex-col">
                      <p className="font-gilroy font-bold text-[14.5px] leading-[19px] text-[#222] mb-2">{o.title}</p>
                      <p className="font-gilroy text-[13px] leading-[18px] text-[#444] mb-3"><span className="text-[#1FA463] font-bold">✓ Рішення:</span> {o.text}</p>
                      <span className="mt-auto self-start inline-flex items-center gap-1 text-[11px] font-bold text-white bg-[#4348AE] rounded-full px-2.5 py-1 leading-[15px]">⏱ {o.when}</span>
                    </div>
                  ))}
                </div>
                <p className="font-gilroy text-[14.5px] leading-[21px] text-[#3A3A3A] mt-6 text-center font-medium">
                  Саме тому ми зібрали для вас <span className="text-[#4348AE] font-bold">повний набір — нижче</span>. Кожен засіб закриває окрему вашу потребу, а в системі вони дають максимальний результат, який неможливо отримати випадковими засобами.
                </p>
              </div>

              {/* Recommended products under the profile — highlighted block */}
              <div id="routine" className="scroll-mt-28 mt-6 -mx-6 sm:mx-0 text-left rounded-[24px] bg-gradient-to-b from-[#F3F0FE] to-white border border-[#E4DEF6] p-3 sm:p-6 shadow-[0_10px_30px_rgba(96,70,163,0.10)]">
                <p className="text-center text-[12px] uppercase tracking-[0.22em] text-[#4348AE] font-bold mb-2">Персональна добірка</p>
                <h3 className="font-bebas uppercase text-black text-[34px] sm:text-[44px] leading-[1.02] mb-5 text-center">Ваш догляд</h3>

                {swapNotice && (
                  <div className="mb-6 rounded-[16px] border border-[#F5C2C2] bg-[#FDECEC] px-5 py-4 text-[14px] font-gilroy text-[#9B2C2C]">
                    {swapNotice}
                  </div>
                )}

                {recsLoading && (
                  <div className="py-12 text-center text-[#666] font-gilroy">Підбираємо засоби під вашу шкіру…</div>
                )}

                {!recsLoading && recs && recs.length > 0 && (
                  <>
                    <div className="mb-4 flex justify-center gap-1.5">
                      {plans.map((plan, i) => i < 2 && (plan.length >= routine.length || plan.length <= i) ? null :
                        <button type="button" key={i} aria-pressed={tier === i} disabled={addingAll} onClick={() => { setTier(i); setAddedAll(false) }}
                          className="relative min-w-0 flex-1 rounded-xl border border-[#BCC2F4] py-3 text-[13px] sm:text-[15px] aria-pressed:bg-[#4348AE] aria-pressed:text-white">
                          {['Старт','Основний','Повний'][i]}
                          {offers[i].discount > 0 && <span className="absolute -top-3 right-1 rounded-full bg-[#AF1A56] px-2 py-0.5 text-xs font-semibold text-white">−{i === 1 ? 5 : 10}%</span>}
                          <strong className="block">{uah(offers[i].total)}</strong>
                        </button>)}
                    </div>
                    {bundle ? <div className="mb-5">{bundleOffer}</div> : hasOffer && (
                      <button type="button" disabled={addingAll} onClick={() => { setTier(2); setAddedAll(false) }}
                        className="mb-4 w-full rounded-xl bg-[#FFE0EC] p-3 text-sm font-semibold text-[#94184B]">
                        {offers[1].discount > 0 ? 'Основний −5% · Повний −10%' : 'Повний набір зі знижкою −10%'} →
                      </button>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                      {selection.map((r, index) => (
                        <div key={r.slotKey} className="flex flex-col rounded-[18px] border border-[#ECECF3] bg-white overflow-hidden shadow-[0_2px_12px_rgba(0,0,0,0.05)] hover:shadow-[0_8px_24px_rgba(96,70,163,0.14)] transition-shadow duration-200">
                          <Link href={`/product/${r.id}`} className="relative block aspect-square bg-[#F8F7FB]">
                            {r.image && <Image src={r.image} alt={r.name} fill className="object-contain p-3 sm:p-4" sizes="(min-width: 640px) 340px, 92vw" />}
                            <span className="absolute top-3 left-3 text-[11px] font-bold uppercase tracking-wide text-white bg-[#4348AE] rounded-[8px] px-2.5 py-1 shadow-[0_2px_8px_rgba(96,70,163,0.4)]">{r.slotLabel}</span>
                          </Link>
                          <div className="flex flex-col flex-1 p-4">
                            <Link href={`/product/${r.id}`} className="block">
                              {r.brand && <span className="block text-[11px] uppercase tracking-wide text-[#999]">{r.brand}</span>}
                              <h4 className="font-gilroy font-semibold text-[15px] leading-[20px] text-black line-clamp-2 hover:text-[#4348AE] transition-colors">{r.name}</h4>
                            </Link>
                            <p className="mt-1.5 font-gilroy text-[13px] leading-[18px] text-[#777]">{SLOT_ROLE[r.slotKey]}</p>
                            {r.blurb && <p className="mt-1 font-gilroy text-[13px] leading-[18px] text-[#555] line-clamp-2">{r.blurb}</p>}
                            <div className="mt-auto pt-3">
                              {bundle && r.eligible === false && <p className="text-xs text-[#454565]">Без додаткової знижки</p>}
                              {bundle && r.eligible !== false ? (
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                  <span className="rounded-md bg-[#AF1A56] px-2 py-1 text-[12px] font-semibold text-white">{tier === 1 ? '−5% в основному наборі' : '−10% у повному наборі'}</span>
                                  <div className="flex w-full items-baseline gap-2">
                                    <strong className="text-[22px] text-[#A52057]">{uah(offer.prices[index])}</strong>
                                    <s className="text-[15px] text-[#686277]">{uah(Number(r.price))}</s>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-[18px] text-black">{uah(Number(r.price))}</span>
                                  {r.originalPrice && r.originalPrice > (r.price || 0) && (
                                    <s className="text-[#686277] text-[13px]">{uah(r.originalPrice)}</s>
                                  )}
                                </div>
                              )}
                              <button
                                type="button"
                                disabled={addingAll || !!addingId || inCart(r.id)} onClick={() => addOne(r.id)}
                                className={`mt-2.5 w-full h-[42px] rounded-[12px] text-[14px] font-semibold transition-colors ${
                                  addedId === r.id || addingId === r.id ? 'bg-[#4348AE] text-white' : 'bg-[#E2F9FF] text-black hover:bg-[#cdeef6]'
                                }`}
                              >
                                {addingId === r.id ? 'Додаю…' : addedId === r.id || inCart(r.id) ? '✓ Додано' : bundle ? 'Додати окремо · ' + uah(Number(r.price)) : 'У кошик'}
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {bundle ? <div className="mt-5">{bundleOffer}</div> : (
                      <button type="button" onClick={addAll} disabled={addingAll || !!addingId}
                        className={actionStyle + ' mt-5'}>
                        {addingAll ? 'Додаю…' : addedAll ? '✓ Додано в кошик' : 'Додати добірку в кошик'}
                      </button>
                    )}
                  </>
                )}

                {!recsLoading && recs && recs.length === 0 && (
                  <p className="py-6 text-center text-[#666] font-gilroy">
                    Не вдалося підібрати товари автоматично.{' '}
                    <Link href={`/catalog?concern=${result.concern}`} className="text-[#4348AE] underline">Перегляньте каталог за потребою →</Link>
                  </p>
                )}
              </div>

              <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
                <Link href={`/catalog?concern=${result.concern}`} className="inline-flex items-center justify-center h-[50px] px-8 rounded-[12px] bg-[#4348AE] text-white font-semibold hover:bg-[#373B8A] transition-colors">
                  Підібрати догляд: {CONCERN_LABEL[result.concern]}
                </Link>
                <Link href="/catalog" className="inline-flex items-center justify-center h-[50px] px-8 rounded-[12px] border border-black text-black font-semibold hover:bg-black hover:text-white transition-colors">
                  Весь каталог
                </Link>
              </div>

              <button type="button" onClick={restart} className="mt-6 text-[14px] text-[#666] hover:text-black underline">Пройти тест ще раз</button>
              <p className="mt-6 text-[12px] text-[#999] max-w-[520px] mx-auto">Це орієнтовний онлайн-тест для підбору догляду, а не медичний діагноз. За потреби зверніться до дерматолога чи косметолога.</p>
            </div>
          )}
        </div>
      </section>
      <Footer />
    </main>
  )
}
