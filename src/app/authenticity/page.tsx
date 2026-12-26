import type { Metadata } from 'next'
import Link from 'next/link'
import Footer from '@/components/layout/Footer'
import { guides } from '@/data/brandGuides'

const title = 'Як перевірити походження й оригінальність косметики'
const description = 'Де знайти назву корейською, що звірити на упаковці та як перевірити пристрій Medicube AGE-R за інструкцією виробника.'
export const metadata:Metadata = {title, description, alternates:{canonical:'/authenticity'}, openGraph:{title,description,url:'/authenticity'}}

const examples = [
  ['medicube', 0, 'Medicube Kojic Acid Turmeric Vita Capsule Cream', '코직애씨드 터메릭 비타 캡슐 크림', 'У серії є кілька різних засобів. Звір слова Vita Capsule Cream, щоб упізнати крем із капсулами.', 'medicube-kojic-acid-turmeric-vita-capsul-84'],
  ['vt-cosmetics', 0, 'VT PDRN Essence 100', '피디알엔 에센스 100', 'Звір повну назву разом із числом 100. Об’єм вказано окремо в мілілітрах.', 'vt-cosmetics-pdrn-essence-100-веганська--118'],
  ['skinfood', 0, 'Skinfood Berry Moisturizing Sun Cream', '베리 수분 선크림', 'У каталозі Berry Sun знайди зволожувальну версію й перевір об’єм 50 мл.', 'skinfood-berry-moisture-sun-cream-spf50--137'],
] as const

export default function Authenticity() {
  return <main className="min-h-screen bg-[#E2F9FF] font-gilroy text-[#24243a]">
    <article className="mx-auto max-w-5xl px-4 py-10 leading-relaxed sm:px-8 sm:py-16 [&_a]:font-semibold [&_a]:text-[#393D95] [&_a]:underline [&_a]:underline-offset-4">
      <Link href="/brands">← Бренди</Link>
      <h1 className="mt-5 max-w-3xl text-3xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
      <p className="mt-5 max-w-3xl text-lg">На коробці багато написів корейською? Почни з повної назви й об’єму. Нижче можна відкрити той самий засіб у каталозі eonni та на сайті виробника.</p>
      <section className="my-8 rounded-3xl bg-white p-5 sm:p-8">
        <h2 className="text-2xl font-semibold">Що розповість упаковка</h2>
        <ol className="mt-4 list-decimal space-y-3 pl-5">
          <li><strong>Країна виробництва.</strong> Шукай позначку Made in або 제조국 на конкретному товарі. Корейська назва бренду сама по собі не визначає країну виготовлення.</li>
          <li><strong>Версія засобу.</strong> Звір назву, об’єм або вагу, а для декоративної косметики ще й номер відтінку. Для педів перевір кількість у банці та наявність змінного блока.</li>
          <li><strong>Партія та строк придатності.</strong> Збережи фото коду партії (LOT або 제조번호) і дати на коробці чи флаконі. Якщо маркування нечітке, надішли фото зі всіх боків разом із номером замовлення через <Link href="/contacts">контакти eonni</Link>.</li>
        </ol>
      </section>
      <h2 className="text-2xl font-semibold">Звірити з корейським каталогом</h2>
      <p className="mt-2">Офіційні сторінки допомагають ідентифікувати засіб. Збіг назви, штрихкоду чи фото сам по собі не підтверджує оригінальність окремого екземпляра або шлях його постачання.</p>
      <div className="my-5 grid gap-4 md:grid-cols-3">
        {examples.map(([brand,i,name,kr,tip,id]) => <section key={id} className="flex flex-col gap-3 rounded-3xl bg-white p-5">
          <h3 className="text-lg font-semibold">{name}</h3>
          <p lang="ko" className="text-sm text-[#55546A]">{kr}</p><p>{tip}</p>
          <a className="mt-auto" href={guides[brand].sources[i][1]} target="_blank" rel="noopener noreferrer">Сайт бренду ↗</a>
          <Link href={'/product/' + encodeURIComponent(id)}>Картка eonni →</Link>
        </section>)}
      </div>
      <section className="mt-6 space-y-3 rounded-3xl bg-[#f6f2ff] p-5 sm:p-8">
        <h2 className="text-2xl font-semibold">Окрема перевірка для пристроїв Medicube AGE-R</h2>
        <p>Medicube радить відсканувати QR-код на внутрішньому боці коробки пристрою. На етикетці самого приладу вказані країна, рік і місяць виробництва.</p>
        <p>Якщо лічильник уже показує перевірку, виробник пояснює, що вибірково перевіряє роботу QR-кодів. Ця інструкція стосується саме девайсів AGE-R.</p>
        <a className="inline-block" href="https://themedicube.co.kr/article/faq/3/882278" target="_blank" rel="noopener noreferrer">Інструкція Medicube Korea ↗</a>
      </section>
      <p className="mt-7">Дані продавця та умови покупки наведені в <Link href="/business-terms">публічній оферті</Link>. Якщо отриманий товар відрізняється від замовленого, збережи упаковку й переглянь <Link href="/returns-exchange">умови обміну та повернення</Link>.</p>
    </article>
    <Footer />
  </main>
}
