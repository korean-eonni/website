import { returns } from '@/lib/returnPolicy'
import { DEFAULT_OG_IMAGES } from '@/lib/ogDefault'
import Footer from '@/components/layout/Footer'
import FloatingIcons from '@/components/FloatingIcons'
import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  alternates: { canonical: '/returns-exchange' },
  title: { absolute: 'Повернення та обмін | eonni — Умови повернення косметики' },
  description:
    'Умови повернення та обміну товарів в eonni. Правила для косметики та пристроїв, гарантія і строки звернень. Як зв’язатися з магазином.',
  keywords: 'повернення косметики, обмін товару, 14 днів повернення, eonni',
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Повернення та обмін | eonni',
    description: 'Правила для косметики та пристроїв, гарантія і строки звернень.',
    type: 'website',
    locale: 'uk_UA',
  },
}

const steps = [
  { number: '01', icon: '💬', title: 'Напишіть нам', description: 'Вкажіть товар і бажаний результат. Номер замовлення допоможе нам швидше знайти покупку.' },
  { number: '02', icon: '📋', title: 'Додайте документи', description: 'Для обміну чи звернення щодо якості підготуйте чек, зокрема електронний. Для гарантійного товару додайте документ із датою продажу.' },
  { number: '03', icon: '📦', title: 'Зберіть комплект', description: 'Додайте комплектні аксесуари й документи. За можливості збережіть коробку, щоб захистити товар у дорозі.' },
  { number: '04', icon: '🚚', title: 'Уточніть адресу', description: 'Ми підкажемо відділення Нової пошти та як оформити доставку. Збережіть номер накладної й квитанцію.' },
  { number: '05', icon: '💳', title: 'Отримайте відповідь', description: 'Повідомимо про розгляд звернення й узгодимо потрібні дії. Строки повернення коштів наведено нижче.' },
]

const onlineRules = [returns.online, returns.condition, returns.notice]
const exchangeRules = [returns.exchange, returns.exclusions]

const faqItems = [
  { question: 'Хто оплачує зворотну доставку?', answer: returns.shipping },
  { question: 'Коли повернуть гроші?', answer: returns.refund },
  { question: 'Як звернутися до продавця?', answer: returns.contact },
  { question: 'Що робити, якщо посилка пошкоджена чи прийшов інший товар?', answer: 'Якщо помітили пошкодження, попросіть працівника перевізника скласти акт. За можливості сфотографуйте посилку й товар та напишіть нам якнайшвидше. Фото й акт допомагають з’ясувати обставини. Ми приймемо звернення і без них.' },
  { question: 'Чи діють ці правила для товарів зі знижкою?', answer: 'Так. Знижка сама по собі не обмежує законних прав покупця.' },
  { question: 'Що робити, якщо засіб не підійшов?', answer: 'Якщо не сподобалися аромат чи текстура, це саме по собі не означає, що товар неякісний. Якщо є ознаки недоліку або засіб не відповідає опису, напишіть нам. За можливості вкажіть номер партії з упаковки.' },
]

export default function ReturnsExchangePage() {
  return (
    <main className="min-h-screen bg-[#E2F9FF]">
      {/* Hero */}
      <section className="relative overflow-hidden py-16 sm:py-24">
        <FloatingIcons count={7} offset={2} />
                <div className="relative max-w-[1440px] mx-auto px-6 sm:px-8 lg:px-[72px] xl:px-[100px]">
          <div className="max-w-[800px]">
            <p className="text-[14px] uppercase tracking-[0.2em] text-[#666666]">Повернення та обмін</p>
            <h1 className="mt-4 font-bebas uppercase text-black text-[48px] leading-[52px] sm:text-[64px] sm:leading-[68px] lg:text-[80px] lg:leading-[80px]">
              Як повернути або обміняти товар
            </h1>
            <p className="mt-6 text-black font-gilroy text-[16px] leading-[24px] sm:text-[18px] sm:leading-[28px]">
              Помітили помилку до відправлення? Напишіть нам одразу, щоб ми встигли перевірити замовлення.
              Якщо вже отримали посилку, звірте назву, об’єм і комплект до першого використання.
            </p>
            <p className="mt-4 text-[#4348AE] flex flex-wrap gap-x-5 gap-y-2 underline underline-offset-4">
              <a href="mailto:eonnisupport@gmail.com">eonnisupport@gmail.com</a>
              <a href="#online">Умови повернення</a>
              <a href="#warranty">Гарантія та недоліки</a>
            </p>
          </div>
        </div>
      </section>

      {/* Key Guarantees */}
      <section className="py-8 bg-[#E2F9FF]">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-8 lg:px-[72px] xl:px-[100px]">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-[20px] bg-[#E2F9FF] p-6 border border-[#E5E5E5] text-center">
              <div className="text-4xl mb-3">📅</div>
              <p className="font-bebas uppercase text-[28px] text-black">14 днів</p>
              <p className="text-[14px] text-[#666666]">звичайний строк для повідомлення про відмову від онлайн-покупки</p>
            </div>
            <div className="rounded-[20px] bg-[#E2F9FF] p-6 border border-[#E5E5E5] text-center">
              <div className="text-4xl mb-3">📦</div>
              <p className="font-bebas uppercase text-[28px] text-black">До першого використання</p>
              <p className="text-[14px] text-[#666666]">звірте модель, розмір і комплектацію</p>
            </div>
            <div className="rounded-[20px] bg-[#E2F9FF] p-6 border border-[#E5E5E5] text-center">
              <div className="text-4xl mb-3">💬</div>
              <p className="font-bebas uppercase text-[28px] text-black">24 години</p>
              <p className="text-[14px] text-[#666666]">відповідь на запит</p>
            </div>
          </div>
        </div>
      </section>

      {/* Process Steps */}
      <section className="py-16 sm:py-20">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-8 lg:px-[72px] xl:px-[100px]">
          <div className="text-center max-w-[600px] mx-auto mb-12">
            <p className="text-[12px] uppercase tracking-[0.2em] text-[#999999]">Процес</p>
            <h2 className="mt-3 font-bebas uppercase text-black text-[40px] leading-[44px] sm:text-[52px] sm:leading-[56px]">
              Як оформити повернення
            </h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {steps.map((step, index) => (
              <div key={step.number} className="relative">
                <div className="rounded-[24px] bg-[#F8F7FB] p-5 h-full border border-[#E5E5E5]">
                  <div className="text-3xl mb-4">{step.icon}</div>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-8 h-8 rounded-full bg-[#BCC2F4] flex items-center justify-center text-[12px] font-bold text-black">
                      {step.number}
                    </span>
                  </div>
                  <h3 className="font-bebas uppercase text-[22px] text-black mb-2">{step.title}</h3>
                  <p className="font-gilroy text-[14px] leading-[20px] text-[#666666]">{step.description}</p>
                </div>
                {index < steps.length - 1 && (
                  <div className="hidden lg:block absolute top-1/2 -right-3 transform -translate-y-1/2 text-[#BCC2F4]">
                    →
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="online" className="scroll-mt-28 py-16 sm:py-20 bg-[#E2F9FF]">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-8 lg:px-[72px] xl:px-[100px]">
          <div className="grid gap-8 lg:grid-cols-2">
            {/* Distance purchase */}
            <div className="rounded-[28px] bg-[#E2F9FF] p-8 shadow-[0_10px_40px_rgba(0,0,0,0.06)]">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-full bg-[#E8F5E9] flex items-center justify-center text-2xl">
                  📦
                </div>
                <h3 className="font-bebas uppercase text-[28px] text-black">Відмова від онлайн-покупки</h3>
              </div>
              <ul className="space-y-3">
                {onlineRules.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span aria-hidden="true" className="text-[#4348AE]">•</span>
                    <span className="font-gilroy text-[15px] text-[#444444]">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Exchange */}
            <div className="rounded-[28px] bg-[#E2F9FF] p-8 shadow-[0_10px_40px_rgba(0,0,0,0.06)]">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center text-2xl">
                  🔄
                </div>
                <h3 className="font-bebas uppercase text-[28px] text-black">Обмін товару належної якості</h3>
              </div>
              <ul className="space-y-3">
                {exchangeRules.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span aria-hidden="true" className="text-[#4348AE]">•</span>
                    <span className="font-gilroy text-[15px] text-[#444444]">{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 p-4 rounded-[12px] bg-[#FFF8E9] border border-[#FFE0B2]">
                <p className="text-[13px] text-[#666666]">
                  <strong>Косметика.</strong> Звірте склад, назву та об’єм до відкриття захисної мембрани.
                  Якщо сумніваєтеся у виборі, напишіть нам перед нанесенням засобу.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="warranty" className="scroll-mt-28 px-6 sm:px-8 pt-14">
        <div className="mx-auto max-w-[940px] space-y-4 text-[16px] leading-6 text-[#34344D]">
          <h2 className="font-bebas text-4xl text-black">Пристрої, гарантія та недоліки</h2>
          <p><strong>Medicube Booster Pro та X2.</strong> Звірте модель, колір, комплект і серійний номер, якщо він є. Збережіть документи та аксесуари. Якщо плануєте відмовитися від покупки, утримайтеся від процедур на шкірі. Огляд і перевірка відрізняються від користування приладом для догляду.</p>
          <p>{returns.warranty}</p>
          <p>{returns.defect}</p>
          <p>Якщо прилад не працює, опишіть несправність. Можна додати коротке відео. Для перевірки якості ми можемо попросити передати прилад. Ви маєте право брати участь у перевірці особисто або через представника.</p>
          <p className="text-sm text-[#4348AE] flex flex-wrap gap-4 underline underline-offset-4">
            <Link href="/business-terms#section-6">Публічна оферта</Link>
            <a href="https://zakon.rada.gov.ua/laws/show/1023-12#Text">Закон України «Про захист прав споживачів»</a>
            <a href="https://zakon.rada.gov.ua/laws/show/172-94-%D0%BF#Text">Постанова КМУ № 172</a>
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 sm:py-20">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-8 lg:px-[72px] xl:px-[100px]">
          <div className="text-center max-w-[600px] mx-auto mb-12">
            <p className="text-[12px] uppercase tracking-[0.2em] text-[#999999]">FAQ</p>
            <h2 className="mt-3 font-bebas uppercase text-black text-[40px] leading-[44px] sm:text-[52px] sm:leading-[56px]">
              Часті питання
            </h2>
          </div>
          <div className="max-w-[900px] mx-auto grid gap-4">
            {faqItems.map((item) => (
              <div
                key={item.question}
                className="rounded-[20px] border border-[#E5E5E5] bg-[#E2F9FF] p-6 shadow-[0_4px_20px_rgba(0,0,0,0.04)]"
              >
                <h3 className="font-gilroy text-[18px] font-semibold text-black">{item.question}</h3>
                <p className="mt-3 font-gilroy text-[15px] leading-[24px] text-[#666666]">{item.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 sm:py-20">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-8 lg:px-[72px] xl:px-[100px]">
          <div className="rounded-[28px] bg-gradient-to-r from-[#F6F1FF] to-[#FFE8F0] p-10 sm:p-12">
            <div className="grid gap-8 lg:grid-cols-[1fr,auto] items-center">
              <div>
                <h2 className="font-bebas uppercase text-black text-[36px] sm:text-[44px]">
                  Потрібна допомога з поверненням?
                </h2>
                <p className="mt-3 font-gilroy text-[16px] text-[#444444] max-w-[500px]">
                  Напишіть нам і вкажіть назву товару або номер замовлення.
                </p>
              </div>
              <div className="flex flex-wrap gap-4">
                <a
                  href="mailto:eonnisupport@gmail.com"
                  className="inline-flex h-[50px] px-8 items-center justify-center rounded-[12px] bg-black text-white uppercase font-gilroy text-[15px] font-semibold hover:opacity-80 transition-opacity"
                >
                  Написати на email
                </a>
                <a
                  href="https://t.me/Eonni_KC"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-[50px] px-8 items-center justify-center rounded-[12px] bg-[#E2F9FF] text-black uppercase font-gilroy text-[15px] font-semibold hover:bg-[#F8F7FB] transition-colors border border-[#E5E5E5]"
                >
                  Telegram
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  )
}
