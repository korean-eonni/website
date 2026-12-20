// Search only. Keep the full catalogue name in the H1, social cards and product data.
// The sheet uses "brand, model, Ukrainian details[, pack]". Leave unknown formats intact.
function searchTitle(name: string): string {
  const set = name.match(/^Подарунковий набір «[^»]+»/)
  if (set) return set[0]
  const [brand, model, ...details] = name.split(', ')
  if (!brand || !model || /[а-яіїєґ]/i.test(model)) return name
  const multi = brand.match(/^(\d+\+\d+) (педів|патчів) (Mediheal)$/i)
  if (multi) return multi[3] + ' ' + model + ', ' + multi[1] + ' ' + multi[2]
  if (!/^[a-z][a-z .&-]*$/i.test(brand)) return name
  const base = brand + ' ' + model
  if (!details.length || (model.endsWith(' Pink') && details[details.length - 1] === 'рожевий')) return base
  const variant = details[details.length - 1].trim()
  if (/^(рожевий|жовтий|чорний|білий|сірий)$/i.test(variant)) return base + ' — ' + variant
  if (/^\d+(?:,\d+)? (мл|г|шт\.|педів|патчів|патчі|мармеладок|стіків)(?:$| )/.test(variant)) {
    return base + ', ' + variant.replace(/ в упаковці$/, '')
  }
  return base
}

const shortTitles = new Map<string, string>([
  ['Torriden Dive-In Set', 'Torriden Dive-In Set — набір для зволоження обличчя'],
  ['Medicube Rosemary PDRN Set', 'Medicube Rosemary PDRN Set — набір для волосся'],
  ['Medicube Red Centellaca Mask', 'Medicube Red Centellaca Mask — заспокійлива маска'],
  ['Medicube Jelly Brush', 'Medicube Jelly Brush — силіконова лопатка для масок'],
  ['Medicube Zero Keratin Pad', 'Medicube Zero Keratin Pad — двосторонній гомаж-пед'],
  ['Medicube Body Shower Towel', 'Medicube Body Shower Towel — рушник для душу'],
  ['Medicube Zero Pore Serum 2.0', 'Medicube Zero Pore Serum 2.0 — сироватка для звуження пор'],
  ['Medicube Zero Pore Toner', 'Medicube Zero Pore Toner — тонер з AHA, BHA і PHA'],
  ['Medicube Deep Vita C Capsule Serum', 'Medicube Deep Vita C Capsule Serum — сироватка з вітаміном С'],
  ['Medicube PDRN Pink Collagen Bubble Serum + PDRN Pink Collagen Gel Toner Pad', 'Medicube PDRN Pink Collagen — Bubble Serum + Gel Toner Pad'],
  ['UNOVE Deep Damage Repair Shampoo', 'UNOVE Deep Damage Repair Shampoo — шампунь для пошкодженого волосся'],
  ['UNOVE Glow Hand Cream Rosy Aura', 'UNOVE Glow Hand Cream Rosy Aura — крем для рук'],
  ['UNOVE Glow Hand Wash Rosy Aura', 'UNOVE Glow Hand Wash Rosy Aura — мило для рук'],
  ['CJ WELLCARE MelaMate Gummies Variety Pack, 40 шт.', 'CJ WELLCARE MelaMate Gummies Variety Pack, 4 смаки, 40 шт.'],
])

// Specific copy for long summaries and variants with similar descriptions.
// A change of model or pack falls back to the current product description.
const descriptions = new Map<string, string>([
  ['Medicube PDRN Pink Hyaluronic Moisturizing Cream mini, 15 г', 'У мініупаковці 15 г зволожувального крему Medicube з PDRN та гіалуроновою кислотою. Компактний формат для подорожі або знайомства з кремом.'],
  ['Medicube Exosome Cica Calming Pad, 10 педів', 'Упаковка з 10 заспокійливих педів Medicube з центелою та екзосомами для чутливої шкіри. Зручно взяти із собою замість великої банки.'],
  ['Medicube Deep Vita C Pad, 10 педів', '10 тонер-педів Medicube з вітаміном С для догляду за шкірою з нерівним тоном. Дорожній формат Deep Vita C Pad.'],
  ['Medicube Red Succinic Acid Peeling Pad, 10 педів', 'Дорожня упаковка Red Succinic Acid Peeling Pad із 10 пілінг-педами з бурштиновою кислотою для догляду за шкірою, схильною до висипань.'],
  ['Medicube Zero Pore Pad 2.0, 10 педів', 'Мала упаковка Medicube Zero Pore Pad 2.0 містить 10 педів з AHA та BHA для догляду за порами й ділянками з чорними цятками.'],
  ['Подарунковий набір «Чисті пори»', 'Чотири кроки догляду за шкірою з розширеними порами. У наборі засоби з AHA, BHA та PHA для контролю себуму й охолоджувальна маска в подарунок.'],
  ['Подарунковий набір «Без висипань»', 'Набір із чотирьох засобів для шкіри, схильної до висипань. У складі бурштинова кислота, ніацинамід і цинк. Заспокійлива маска в подарунок.'],
  ['Подарунковий набір «Сяяння та рівний тон»', 'Чотири засоби з вітаміном С, коєвою кислотою та куркумою для догляду за шкірою з пігментацією. Освітлювальна тканинна маска в подарунок.'],
  ['Подарунковий набір «Глибоке зволоження»', 'Догляд за сухою шкірою у чотири кроки, від очищення до крему. Набір із гіалуроновою кислотою, PDRN і пептидами та тканинна маска в подарунок.'],
  ['Torriden Dive-In Set', 'Набір Torriden з 5D гіалуроновою кислотою для зволоження обличчя. До нього входять тонер 300 мл, сироватка 50 мл і крем 80 мл.'],
  ['Medicube Rosemary PDRN Set', 'Три засоби з розмарином та PDRN для тонкого волосся. У наборі шампунь 400 мл, кондиціонер 250 мл і сироватка з масажером 20 мл.'],
  ['Medicube S.O.S Invisible Patch, 36 шт.', 'Тонкі гідроколоїдні патчі з саліциловою кислотою та олією чайного дерева захищають ділянку висипання від дотиків. У пачці 36 патчів.'],
  ['Medicube Salmon DNA Collagen, 15 шт.', '15 розчинних плівок зі смаком зеленого винограду. Містять PDRN, рибний колаген і гіалуронову кислоту.'],
  ['Medicube AGE-R Glutathione Glow Capsule Cream, 50 мл', 'Капсульний крем із глутатіоном, пептидами й церамідами для тьмяної шкіри. Зволожує та допомагає вирівняти тон обличчя. Об’єм 50 мл.'],
  ['Medicube AGE-R Glutathione Glow Toner, 140 мл', 'Двофазний тонер для тьмяної шкіри з нерівним тоном. Містить глутатіон 500 ppm, ніацинамід, альфа-арбутин і шість пептидів. Об’єм 140 мл.'],
  ['Medicube PDRN Silky Sunscreen Stick SPF50+, 20 г', 'Сонцезахисний стік SPF50+ PA++++ із PDRN і церамідами. Має округлу форму та залишає шовковистий фініш без білого нальоту. Вага 20 г.'],
  ['CJ WELLCARE MelaMate Gummy, 20 мармеладок', 'Мармеладки зі смаком терпкої вишні та рослинним мелатоніном із фісташки. У пачці 20 мармеладок, кожна містить 1 мг мелатоніну.'],
  ['CJ WELLCARE MelaMate Gummy, 40 мармеладок', 'Велика упаковка MelaMate Gummy зі смаком терпкої вишні. 40 мармеладок із рослинним мелатоніном із фісташки, по 1 мг у кожній.'],
  ['VITAHALO Pomegranate Collagen Jelly Stick, 20 г × 30 стіків', 'Гранатове желе з низькомолекулярним рибним колагеном у порційних стіках. У коробці 30 стіків по 20 г, у кожному 1000 мг колагену.'],
  ['UNOVE Water Essence Mist, 200 мл', 'Двофазний міст із протеїнами та п’ятьма рослинними оліями для сухого волосся. Зменшує пухнастість і статичну електрику. Флакон 200 мл.'],
  ['UNOVE Water Essence Mist, 200 мл + 30 мл', 'Міст-есенція для сухого волосся у двох форматах. Флакон 200 мл для дому та мініатюра 30 мл для подорожей. З протеїнами й рослинними оліями.'],
  ['Medicube AGE-R Booster Pro X2 ZO&FRIENDS Edition', 'Лімітована версія Booster Pro X2 з оформленням та інтерфейсом ZO&FRIENDS. У комплекті захисний ковпачок, підставка й фірмовий мішечок.'],
  ['Medicube AGE-R Booster Pro X2 Pink', 'Рожевий Booster Pro X2 з подвійною робочою поверхнею для домашнього догляду за обличчям. Перегляньте режими, комплектацію та спосіб використання.'],
  ['Medicube AGE-R Booster Pro — жовтий', 'Жовтий б’юті-пристрій Medicube AGE-R Booster Pro для домашнього догляду. Чотири режими для роботи з текстурою, тонусом і сяянням шкіри.'],
  ['Medicube AGE-R Booster Pro — рожевий', 'Рожевий Medicube AGE-R Booster Pro для догляду за обличчям удома. Дізнайтеся, як користуватися чотирма режимами та поєднувати їх із косметикою.'],
  ['Medicube Zero Pore Moisture Sun Serum SPF50+ PA++++, 50 мл', 'Сонцезахисна сироватка SPF50+ PA++++ з ніацинамідом і 10 типами гіалуронової кислоти. Легка текстура та матовий фініш без білого сліду.'],
  ['Medicube Zero Pore One Day Cream mini, 10 мл', 'Мініатюра крему Zero Pore One Day Cream для догляду за шкірою з розширеними порами. Об’єм 10 мл зручний для знайомства із засобом і подорожей.'],
  ['Medicube Zero Pore One Day Cream, 50 мл', 'Повнорозмірний крем Zero Pore One Day Cream для контролю себуму. Допомагає зробити пори менш помітними та вирівняти текстуру шкіри. Об’єм 50 мл.'],
  ['Medicube Jelly Brush', 'М’яка силіконова лопатка для рівномірного нанесення масок і кремів. Підходить для нічних масок-плівок Medicube та легко миється.'],
  ['Medicube Red Toner 2.0 Plus, 200 мл', 'Тонер для шкіри, схильної до висипань. Містить ніацинамід, саліцилову кислоту, колоїдну сірку, цинк PCA й олію чайного дерева. Флакон 200 мл.'],
  ['Medicube Red Succinic Acid Serum, 30 мл', 'Сироватка для догляду за шкірою з висипаннями та слідами постакне. У складі 1% бурштинової кислоти, 5% ніацинаміду й пантенол. Об’єм 30 мл.'],
  ['Medicube Red Serum Plus, 55 мл', 'Сироватка з Ovalicin™, саліциловою кислотою й олією чайного дерева для шкіри, схильної до висипань та жирного блиску. Об’єм 55 мл.'],
  ['Medicube PDRN Pink One Day Serum, 1,5 мл × 10 шт.', '10 ампул по 1,5 мл із лососевим PDRN для зволоження та сяяння шкіри. Кожна ампула містить окрему порцію сироватки.'],
  ['Medicube PDRN Pink One Day Serum, 1,5 мл × 5 шт.', 'Сироватка з лососевим PDRN для зволоження обличчя та сяяння шкіри. У компактному наборі п’ять окремих ампул по 1,5 мл.'],
  ['Medicube Ultra Light PDRN Pink Peptide Ampoule, 30 мл', 'Ультралегка пептидна сироватка з лососевим PDRN та вісьмома типами гіалуронової кислоти для зволоження шкіри. Флакон 30 мл.'],
  ['Medicube Ultra Light PDRN Pink Peptide Ampoule, 110 мл', 'Великий флакон пептидної сироватки Medicube, 110 мл. Легка текстура з PDRN та вісьмома типами гіалуронової кислоти зволожує шкіру без липкості.'],
])

export function productSearchMetadata(name: string, description: string) {
  const title = searchTitle(name)
  return { title: shortTitles.get(title) ?? title, description: descriptions.get(title) ?? description }
}
