import { returns } from '@/lib/returnPolicy'
import { DEFAULT_OG_IMAGES } from '@/lib/ogDefault'
import Footer from '@/components/layout/Footer'
import FloatingIcons from '@/components/FloatingIcons'
import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  alternates: { canonical: '/business-terms' },
  title: { absolute: 'Умови ведення бізнесу | eonni — Публічна оферта' },
  description:
    'Публічна оферта інтернет-магазину eonni. Умови оформлення замовлення, оплати, доставки, повернення товару та відповідальність сторін.',
  keywords: 'публічна оферта, умови покупки, договір, правила магазину, eonni',
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Умови ведення бізнесу | eonni',
    description: 'Публічна оферта та умови співпраці з інтернет-магазином eonni.',
    type: 'website',
    locale: 'uk_UA',
  },
}

const sections = [
  {
    id: '1',
    title: '1. Загальні положення',
    content: [
      'Цей документ є офіційною публічною офертою ФОП Людвічук Катерина Миколаївна (далі — Продавець) та містить усі істотні умови договору купівлі-продажу товарів через інтернет-магазин eonni.com.ua.',
      'Оформлення замовлення на сайті означає повне та безумовне прийняття Покупцем умов цієї оферти.',
      'Продавець залишає за собою право вносити зміни до цієї оферти. Зміни діють для нових замовлень після публікації. Для вже оформлених замовлень зберігаються погоджені умови та права за законом.',
      'Оферта діє до моменту її відкликання Продавцем.',
    ],
  },
  {
    id: '2',
    title: '2. Предмет договору',
    content: [
      'Продавець зобов\'язується передати у власність Покупця косметичні засоби та супутні товари (далі — Товар), а Покупець зобов\'язується оплатити та прийняти Товар на умовах цієї оферти.',
      'Найменування, кількість, ціна та інші характеристики Товару визначаються на підставі інформації, розміщеної на сайті, та підтверджуються при оформленні замовлення.',
      'Зображення товарів на сайті є ілюстративними та можуть незначно відрізнятися від фактичного вигляду товару.',
    ],
  },
  {
    id: '3',
    title: '3. Оформлення замовлення',
    content: [
      'Замовлення оформлюється Покупцем самостійно на сайті eonni.com.ua або через месенджери та соціальні мережі Продавця.',
      'При оформленні замовлення Покупець зобов\'язується надати достовірні контактні дані: ім\'я, номер телефону, email, адресу доставки.',
      'Після оформлення замовлення Покупець отримує підтвердження на вказаний email та/або телефон.',
      'Продавець має право відмовити в оформленні замовлення у випадку надання недостовірних даних або неможливості зв\'язатися з Покупцем.',
      'Замовлення вважається прийнятим до виконання після підтвердження менеджером.',
    ],
  },
  {
    id: '4',
    title: '4. Ціни та оплата',
    content: [
      'Ціни на Товари вказані на сайті в українських гривнях та включають усі податки.',
      'Продавець залишає за собою право змінювати ціни на Товари. Ціна, зафіксована в момент оформлення замовлення, є остаточною для цього замовлення.',
      'Оплата здійснюється одним із способів: онлайн-оплата банківською карткою (Visa, Mastercard); оплата при отриманні (накладений платіж); оплата на розрахунковий рахунок ФОП.',
      'При оплаті онлайн замовлення передається в обробку після надходження коштів.',
      'При оплаті накладеним платежем Покупець сплачує додаткову комісію перевізника.',
    ],
  },
  {
    id: '5',
    title: '5. Доставка',
    content: [
      'Доставка здійснюється службою доставки Нова Пошта.',
      'Вартість доставки розраховується згідно з тарифами перевізника та сплачується Покупцем, якщо інше не зазначено в умовах акції.',
      'Термін доставки залежить від обраного способу та регіону: зазвичай 1-3 робочі дні.',
      'Замовлення, оформлені та оплачені до 16:00 у робочі дні, відправляємо того ж дня.',
      'Ризик випадкової втрати або пошкодження Товару переходить до Покупця з моменту отримання посилки.',
      'Просимо перевірити посилку при отриманні. Відсутність огляду не скасовує законних прав покупця.',
    ],
  },
  {
    id: '6',
    title: '6. Повернення та обмін',
    content: [
      returns.online,
      returns.notice,
      returns.condition,
      returns.contact,
      returns.shipping,
      returns.exchange,
      returns.exclusions,
      returns.warranty,
      returns.defect,
      returns.refund,
    ],
  },
  {
    id: '7',
    title: '7. Гарантії та відповідальність',
    content: [
      'Продавець гарантує, що всі Товари є оригінальними та мають відповідні сертифікати якості.',
      'Індивідуальна реакція сама по собі не доводить дефекту. Звернення щодо якості, безпечності або неповної інформації про товар розглядаємо відповідно до закону.',
      'Перед використанням нового продукту рекомендується провести тест на алергічну реакцію.',
      'Продавець не несе відповідальності за затримки доставки, спричинені діями перевізника або форс-мажорними обставинами.',
      'Покупець несе відповідальність за достовірність наданих контактних даних.',
    ],
  },
  {
    id: '8',
    title: '8. Персональні дані',
    content: [
      'Оформлюючи замовлення, Покупець надає згоду на обробку персональних даних відповідно до Закону України «Про захист персональних даних».',
      'Персональні дані використовуються виключно для виконання замовлення та комунікації з Покупцем.',
      'Продавець зобов\'язується не передавати персональні дані третім особам, крім випадків, передбачених законодавством.',
      'Детальніше — у Політиці конфіденційності.',
    ],
  },
  {
    id: '9',
    title: '9. Форс-мажор',
    content: [
      'Сторони звільняються від відповідальності за невиконання зобов\'язань у разі настання форс-мажорних обставин: війна, стихійні лиха, страйки, рішення державних органів тощо.',
      'Сторона, для якої настали форс-мажорні обставини, зобов\'язана повідомити іншу сторону протягом 3 днів.',
    ],
  },
  {
    id: '10',
    title: '10. Вирішення спорів',
    content: [
      'Усі спори вирішуються шляхом переговорів.',
      'У разі неможливості досягти згоди — спори вирішуються у судовому порядку відповідно до законодавства України.',
    ],
  },
]

export default function BusinessTermsPage() {
  return (
    <main className="min-h-screen bg-[#E2F9FF]">
      {/* Hero */}
      <section className="relative overflow-hidden py-16 sm:py-20">
        <FloatingIcons count={7} offset={2} />
                <div className="relative max-w-[1440px] mx-auto px-6 sm:px-8 lg:px-[72px] xl:px-[100px]">
          <p className="text-[14px] uppercase tracking-[0.2em] text-[#666666]">Юридична інформація</p>
          <h1 className="mt-4 font-bebas uppercase text-black text-[48px] leading-[52px] sm:text-[64px] sm:leading-[68px] lg:text-[72px] lg:leading-[76px]">
            Умови ведення бізнесу
          </h1>
          <p className="mt-6 text-black font-gilroy text-[16px] leading-[24px] sm:text-[18px] sm:leading-[28px] max-w-[720px]">
            Публічна оферта інтернет-магазину eonni. Оформлюючи замовлення, ви погоджуєтесь з умовами, 
            викладеними нижче. Будь ласка, уважно ознайомтесь з документом.
          </p>
          <div className="mt-6 text-[14px] text-[#666666]">
            Остання редакція: 21 грудня 2026 року
          </div>
        </div>
      </section>

      {/* Quick Navigation */}
      <section className="py-8 border-y border-[#E5E5E5] bg-[#E2F9FF]">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-8 lg:px-[72px] xl:px-[100px]">
          <p className="text-[12px] uppercase tracking-[0.2em] text-[#999999] mb-4">Швидка навігація</p>
          <div className="flex flex-wrap gap-2">
            {sections.map((section) => (
              <a
                key={section.id}
                href={`#section-${section.id}`}
                className="px-4 py-2 rounded-full bg-[#E2F9FF] text-[14px] text-black hover:bg-[#BCC2F4] transition-colors border border-[#E5E5E5]"
              >
                {section.title.split('. ')[1]}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Content */}
      <section className="py-16 sm:py-20">
        <div className="max-w-[900px] mx-auto px-6 sm:px-8">
          <div className="space-y-12">
            {sections.map((section) => (
              <div
                key={section.id}
                id={`section-${section.id}`}
                className="scroll-mt-32"
              >
                <h2 className="font-bebas uppercase text-[32px] sm:text-[36px] text-black mb-6">
                  {section.title}
                </h2>
                <div className="space-y-4">
                  {section.content.map((paragraph, index) => (
                    <p
                      key={index}
                      className="font-gilroy text-[16px] leading-[26px] text-[#444444]"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Seller Details */}
          <div className="mt-16 rounded-[24px] bg-[#F8F7FB] p-8">
            <h3 className="font-bebas uppercase text-[28px] text-black mb-4">Реквізити продавця</h3>
            <div className="grid gap-3 font-gilroy text-[16px] text-[#444444]">
              <p><strong>Продавець:</strong> ФОП Людвічук Катерина Миколаївна</p>
              <p><strong>ІПН:</strong> 3402113126</p>
              <p><strong>Адреса:</strong> м. Київ, вул. Левка Лук&apos;яненка, буд. 21</p>
              <p><strong>Email:</strong> eonnisupport@gmail.com</p>
              <p><strong>Телефон:</strong> +380 93 893 93 11</p>
            </div>
          </div>

          {/* Related Links */}
          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            <Link
              href="/privacy-policy"
              className="rounded-[16px] border border-[#E5E5E5] bg-[#E2F9FF] p-6 hover:shadow-[0_8px_30px_rgba(0,0,0,0.08)] transition-shadow"
            >
              <p className="font-bebas uppercase text-[22px] text-black">Політика конфіденційності</p>
              <p className="mt-2 text-[14px] text-[#666666]">Як ми захищаємо ваші персональні дані</p>
            </Link>
            <Link
              href="/returns-exchange"
              className="rounded-[16px] border border-[#E5E5E5] bg-[#E2F9FF] p-6 hover:shadow-[0_8px_30px_rgba(0,0,0,0.08)] transition-shadow"
            >
              <p className="font-bebas uppercase text-[22px] text-black">Повернення та обмін</p>
              <p className="mt-2 text-[14px] text-[#666666]">Детальні умови та процедура</p>
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  )
}
