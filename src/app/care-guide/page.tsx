import type { Metadata } from 'next'
import Link from 'next/link'
import Footer from '@/components/layout/Footer'
import { guides } from '@/data/brandGuides'
import { lineHref } from '@/data/brandLines'

const title = 'Як вибрати корейський догляд'
const description = 'Порівнюємо педи Medicube і Mediheal, сироватки та есенції для обличчя, маску й незмивний кондиціонер UNOVE.'
export const metadata: Metadata = {title, description, alternates:{canonical:'/care-guide'}, openGraph:{title, description, url:'/care-guide'}}

type Choice = [string, string, string, string, string, number, string]
const sections: {id:string; label:string; title:string; lead:string; choices:Choice[]}[] = [
  {
    id:'pads', label:'Тонер-педи', title:'Заспокоїти шкіру чи згладити рельєф?',
    lead:'У всіх трьох баночках педи, але вони виконують різні завдання. Зверни увагу і на склад, і на спосіб нанесення.',
    choices:[
      ['Для локальної маски', 'Mediheal Teatree Trouble Pad', 'Комплекс із чайним деревом допомагає заспокоїти шкіру. Після вмивання можна протерти обличчя або залишити пед на потрібній ділянці на 15 хвилин.', 'mediheal','teatree',0,'mediheal-teatree-trouble-pad-тонер-пади--114'],
      ['Для ферментного відлущування', 'Mediheal Phyto-Enzyme Peeling Pad', 'Поєднує фермент папаї з LHA. Обери ці педи, якщо хочеш попрацювати з відчуттям шорсткості. В описі виробника за посиланням показано змінний блок.', 'mediheal','phyto-enzyme',1,'mediheal-phyto-enzyme-peeling-pad-фермен-115'],
      ['Для двоетапного нанесення', 'Medicube Zero Pore Pad 2.0', 'У формулі є AHA та BHA. Почни з рельєфного боку, рухаючись від центру обличчя назовні, а тоді переверни пед і проведи гладеньким боком.', 'medicube','zero-pore',2,'medicube-zero-pore-pad-2-0-двосторонні-т-45'],
    ],
  },
  {
    id:'serums', label:'Сироватки й есенції', title:'Зволоження, пептиди чи рослинний PDRN?',
    lead:'Якщо вже знаєш, який компонент хочеш спробувати, порівняй три формули. Назва PDRN на двох флаконах ще не означає однаковий склад.',
    choices:[
      ['Гіалуронова кислота','Torriden DIVE-IN Serum','Сироватка з низькомолекулярною гіалуроновою кислотою. Варіант, коли головна мета догляду — зволоження. Тут порівнюємо флакон 50 мл.', 'torriden','dive-in',0,'torriden-dive-in-low-molecular-hyaluroni-121'],
      ['PDRN із пептидами','Medicube PDRN Pink Peptide Serum','У цій сироватці з PDRN також є ніацинамід і пептиди. Варто придивитися, якщо разом зі зволоженням хочеш додати шкірі сяйва.', 'medicube','pdrn-pink',3,'medicube-pdrn-pink-peptide-serum-сироват-37'],
      ['Рослинний PDRN','VT PDRN Essence 100','VT описує есенцію як веганську та вказує джерело PDRN — дикий женьшень. Після очищення м’яко розподіли невелику кількість по обличчю.', 'vt-cosmetics','pdrn',0,'vt-cosmetics-pdrn-essence-100-веганська--118'],
    ],
  },
  {
    id:'hair', label:'Волосся', title:'Маска чи незмивний кондиціонер UNOVE?',
    lead:'Подумай, на якому етапі потрібен догляд. Маску використовують під час миття, а незмивний кондиціонер зручно нанести перед укладанням.',
    choices:[
      ['Під час миття','Deep Damage Repair Hair Mask','Маска для інтенсивного догляду за сильно пошкодженою довжиною. Зверни увагу на аромат і об’єм. У цій картці — Tender Bloom, 320 мл.', 'unove','deep-damage',0,'unove-deep-damage-repair-hair-mask-tende-125'],
      ['Після миття або на сухі пасма','Frizz-Calming Sleek Leave-In Conditioner','Для гладкості й контролю пухнастості. Розподіли по довжині підсушеного рушником або сухого волосся, уникаючи шкіри голови. Залиш на волоссі без змивання.', 'unove','frizz-calming',1,'6cbf7f3f-508d-436c-868d-bee27d0f9b46'],
    ],
  },
]
export default function CareGuide() {
  return <main className="min-h-screen bg-[#E2F9FF] font-gilroy leading-relaxed text-[#24243a]">
    <article className="mx-auto max-w-6xl px-4 py-10 sm:px-8 sm:py-16">
      <Link href="/brands" className="text-[#393D95]">← Бренди</Link>
      <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
      <p className="mt-4 max-w-2xl text-lg">Почни з одного завдання. У кожній добірці ми зіставили склад, формат або спосіб нанесення за інформацією виробників.</p>
      <nav aria-label="Порівняння" className="mt-5 flex flex-wrap gap-2">
        {sections.map(s => <a key={s.id} className="rounded-3xl bg-[#4348AE] px-4 py-3 font-semibold text-white" href={'#'+s.id}>{s.label} ↓</a>)}
      </nav>
      {sections.map(s => <section key={s.id} id={s.id} className="mt-10 scroll-mt-32">
        <h2 className="text-2xl font-semibold">{s.title}</h2><p className="mt-2 max-w-3xl">{s.lead}</p>
        <div className={'mt-5 grid gap-4 ' + (s.choices.length===3 ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
          {s.choices.map(([goal,name,reason,slug,line,source,id]) => <div key={id} className="flex flex-col gap-3 rounded-3xl bg-white p-5 sm:p-6">
            <p className="text-sm font-semibold text-[#393D95]">{goal}</p>
            <h3 className="text-xl font-semibold">{name}</h3><p>{reason}</p>
            <a className="mb-2 text-sm text-[#55546A] underline underline-offset-4" href={guides[slug].sources[source][1]} target="_blank" rel="noopener noreferrer">Джерело бренду ↗</a>
            <div className="mt-auto flex flex-wrap gap-x-4 gap-y-2 font-semibold text-[#393D95]">
              <Link className="hover:underline" href={'/product/'+encodeURIComponent(id)}>До товару →</Link>
              <Link className="hover:underline" href={lineHref(slug,line)}>Уся лінійка →</Link>
            </div>
          </div>)}
        </div>
      </section>)}
      <aside className="mt-8 rounded-3xl bg-[#fff2f6] p-6">
        <h2 className="text-xl font-semibold">Чим завершити ранковий догляд?</h2>
        <p className="mt-2">{guides.skinfood.notes[1][1].replace('крем','Berry Moisturizing Sun Cream')}</p>
        <Link className="mt-3 inline-block font-semibold text-[#393D95]" href="/brands/skinfood">Skinfood і рекомендації бренду →</Link>
      </aside>
    </article><Footer />
  </main>
}
