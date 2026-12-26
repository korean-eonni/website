// Server-rendered editorial content. Stock, prices and the product list always come from the store.
export type BrandGuide = {
  topic: string
  lead: string
  notes: [string, string][]
  sources: [string, string][]
}

export const guides: Record<string, BrandGuide> = {
  "medicube": {
    "topic": "Догляд за обличчям і девайси AGE-R",
    "lead": "Серії Medicube зручно вибирати за тим, що хочеться змінити в догляді. Для нерівного тону придивися до Kojic Acid Turmeric, для відлущування — до Zero Pore, для зволоження — до PDRN Pink.",
    "notes": [
      [
        "Kojic Acid Turmeric · рівніший тон",
        "У Vita Capsule Cream гель і капсули можна змішувати у різних пропорціях. Для жирної шкіри Medicube пропонує пів капсули на одну лопаточку гелю, для сухої — цілу. Для комбінованої можна розподілити гель по жирніших ділянках, а вміст капсули — по сухіших."
      ],
      [
        "Zero Pore · рельєф шкіри",
        "Педи Zero Pore Pad 2.0 містять AHA та BHA. Після вмивання проведи рельєфним боком від центру обличчя назовні, потім переверни пед і скористайся гладеньким боком."
      ],
      [
        "PDRN Pink · зволоження",
        "У Pink Peptide Serum поєднані PDRN, пептиди й ніацинамід. Це варіант для тих, хто шукає зволожувальну сироватку для сяйва та пружності шкіри."
      ]
    ],
    "sources": [
      [
        "Medicube Korea · крем",
        "https://www.themedicube.co.kr/product/detail.html?cate_no=1231&display_group=1&product_no=2591"
      ],
      [
        "Vita Capsule Cream",
        "https://medicube.us/products/kojic-acid-turmeric-vita-capsule-cream"
      ],
      [
        "Zero Pore Pad",
        "https://medicube.us/products/zero-pore-pad-1"
      ],
      [
        "Pink Peptide Serum",
        "https://medicube.us/products/rose-pdrn-pink-peptide-serum"
      ]
    ]
  },
  "mediheal": {
    "topic": "Маски та тонер-педи",
    "lead": "У Mediheal є педи для різних завдань. Якщо шкіру хочеться заспокоїти, розглянь Teatree. Коли турбує шорсткість, порівняй їх із Phyto-Enzyme.",
    "notes": [
      [
        "Teatree Trouble Pad",
        "Комплекс із чайним деревом допомагає заспокоїти шкіру. Після очищення можна м’яко провести педом по обличчю або залишити на окремих ділянках на 15 хвилин як локальну маску."
      ],
      [
        "Phyto-Enzyme Peeling Pad",
        "Фермент папаї та LHA допомагають відлущувати відмерлі клітини. Це педи для вирівнювання текстури шкіри. Для змінного блока перевір, чи підходить він до твоєї баночки."
      ]
    ],
    "sources": [
      [
        "Teatree Trouble Pad",
        "https://mediheal.com/products/teatree-trouble-pad"
      ],
      [
        "Phyto-Enzyme · змінний блок",
        "https://mediheal.com/products/mediheal-phyto-enzyme-peeling-pad-refill"
      ]
    ]
  },
  "torriden": {
    "topic": "Зволоження обличчя та губ",
    "lead": "У Torriden легко зорієнтуватися за назвою серії. У DIVE-IN шукай зволожувальну сироватку з гіалуроновою кислотою, а в SOLID-IN — есенцію для губ із керамідами.",
    "notes": [
      [
        "DIVE-IN · для обличчя",
        "У назві Low Molecular Hyaluronic Acid Serum бренд підкреслює низькомолекулярну гіалуронову кислоту. У корейському каталозі окрема сироватка представлена у флаконі 50 мл."
      ],
      [
        "SOLID-IN · для губ",
        "Ceramide Lip Essence випускають у тюбику 11 мл. Torriden радить наносити невелику кількість на сухі губи та оновлювати протягом дня за потреби."
      ]
    ],
    "sources": [
      [
        "DIVE-IN 50 мл",
        "https://www.torriden.com/goods/goods_view.php?goodsNo=58"
      ],
      [
        "SOLID-IN 11 мл",
        "https://www.torriden.com/goods/goods_view.php?goodsNo=125"
      ]
    ]
  },
  "unove": {
    "topic": "Догляд за волоссям",
    "lead": "UNOVE пропонує різні формати догляду за довжиною. Обери маску, якщо шукаєш догляд за пошкодженим волоссям, або незмивний кондиціонер, якщо хочеш пригладити пухнасті пасма.",
    "notes": [
      [
        "Deep Damage Repair Hair Mask",
        "Маска для сильно пошкодженого волосся. У корейському каталозі UNOVE є великий формат 320 мл у двох ароматах. Під час вибору звіряй і об’єм, і назву аромату."
      ],
      [
        "Frizz-Calming Sleek Leave-In Conditioner",
        "Незмивний кондиціонер у форматі 150 мл для гладкості волосся. Напис Leave-In на флаконі означає, що після нанесення повертатися в душ не потрібно."
      ]
    ],
    "sources": [
      [
        "Deep Damage Repair",
        "https://www.unoveofficial.com/product/detail.html?product_no=18"
      ],
      [
        "Frizz-Calming Sleek",
        "https://m.unoveofficial.com/product/detail.html?product_no=48"
      ]
    ]
  },
  "lactofit": {
    "topic": "Пробіотики у стіках",
    "lead": "LACTOFIT — лінійка корейської компанії CKD Healthcare. У Gold і Liver Care однаковий формат стіків, але відрізняються склад і кількість у пакованні.",
    "notes": [
      [
        "Gold · 50 стіків",
        "Для корейської версії Gold бренд вказує 50 стіків по 2 г. До складу входять бактерії трьох родів — Lactobacillus, Streptococcus і Bifidobacterium."
      ],
      [
        "Liver Care · 60 стіків",
        "У пакованні 60 стіків по 2 г. Серед компонентів, крім бактеріальних культур, виробник зазначає екстракт розторопші та вітаміни B1, B2 і B6."
      ]
    ],
    "sources": [
      [
        "CKD · Gold",
        "https://www.ckdhc.com/product/productView.do?prodCode=CHC0000010"
      ],
      [
        "CKD · Liver Care",
        "https://ckdhc.com/product/productView.do?category=CKD_CATE00000004&prodCode=CHC0000241&r="
      ]
    ]
  },
  "vitahalo": {
    "topic": "Колаген із гранатом",
    "lead": "VITAHALO входить до портфеля власних брендів Coupang. У корейському огляді виробництва Coupang показує, де створюють продукт із гранатом і колагеном.",
    "notes": [
      [
        "Гранат і колаген",
        "На корейському пакованні назву бренду пишуть 비타할로. Слово 석류 означає гранат, а 콜라겐 — колаген. Так легше звірити назву на коробці з карткою товару."
      ],
      [
        "Інші продукти VITAHALO",
        "Coupang також розповідає про овочеві напої VITAHALO. Щоб знайти продукт із гранатом, звіряй повну назву поруч із логотипом."
      ]
    ],
    "sources": [
      [
        "Coupang · бренди CPLB",
        "https://news.coupang.com/archives/52691/"
      ],
      [
        "Coupang · VITAHALO",
        "https://news.coupang.com/archives/35095/"
      ]
    ]
  },
  "vt-cosmetics": {
    "topic": "Есенція PDRN 100",
    "lead": "У серії PDRN від VT Cosmetics є есенція рослинного походження. Для PDRN Essence 100 бренд використовує компонент із дикого женьшеню.",
    "notes": [
      [
        "Як упізнати есенцію",
        "На корейській сторінці VT вона має назву 피디알엔 에센스 100. Виробник описує формулу як веганську. Звіряй повну назву продукту, включно зі словом Essence."
      ],
      [
        "Коли наносити",
        "За інструкцією VT після очищення розподіли невелику кількість есенції м’якими рухами по обличчю та дай їй увібратися."
      ]
    ],
    "sources": [
      [
        "VT Korea · PDRN Essence 100",
        "https://www.vt-cosmetics.com/product/detail.html?cate_no=516&display_group=1&product_no=1038"
      ]
    ]
  },
  "boh-bioheal": {
    "topic": "Догляд за пружністю шкіри",
    "lead": "BIOHEAL BOH — корейський бренд догляду CJ Olive Young. Одна з його основних серій, Probioderm, присвячена пружності шкіри.",
    "notes": [
      [
        "Як розвивалася серія",
        "У своїй історії бренд виділяє Probioderm Repair Cream як один із ключових засобів 2019 року. У 2021 році лінійку догляду оновили під назвою BIOHEAL BOH."
      ],
      [
        "Що означає TightenBiome",
        "Так бренд називає власний комплекс, який використовує у Probioderm Lifting Cream. Для масок, кремів і патчів склад варто звіряти окремо."
      ]
    ],
    "sources": [
      [
        "CJ Olive Young · BIOHEAL BOH",
        "https://corp.oliveyoung.com/en/business/brand/boh"
      ],
      [
        "BIOHEAL BOH Japan",
        "https://www.biohealboh.jp/"
      ]
    ]
  },
  "cj-wellcare": {
    "topic": "Лінійка MelaMate",
    "lead": "У CJ WELLCARE є кілька форматів MelaMate. Слово Gummy позначає жувальні мармеладки, а Variety Pack — асорті смаків.",
    "notes": [
      [
        "Що в наборі Variety Pack",
        "У корейській презентації асорті бренд перелічує чотири смаки — кисла вишня, маракуя, яблуко з м’ятою та лічі з білим персиком."
      ],
      [
        "Як відрізнити формати",
        "У лінійці також є тонкі плівки Film. Якщо шукаєш саме мармеладки, перевір позначку Gummy на коробці."
      ]
    ],
    "sources": [
      [
        "CJ · MelaMate",
        "https://cjnews.cj.net/?p=77692"
      ]
    ]
  },
  "innerlab": {
    "topic": "Лінійки Health і Beauty",
    "lead": "INNERLAB представлений в офіційному каталозі Celltrion. Бренд розділяє асортимент на два напрями — Health та Beauty.",
    "notes": [
      [
        "Як знайти бренд корейською",
        "В офіційному магазині Celltrion шукай напис 이너랩. У розділі 전체 зібрано обидва напрями бренду."
      ],
      [
        "Позначки в каталозі",
        "헬스라인 відповідає лінійці Health, а 뷰티라인 — Beauty. Для звірки конкретного продукту зістав назву серії, форму випуску та кількість одиниць у пакованні."
      ]
    ],
    "sources": [
      [
        "Celltrion · INNERLAB",
        "https://www.celltrionmall.com/main"
      ]
    ]
  },
  "ardiem": {
    "topic": "Колаген і глутатіон",
    "lead": "У корейському каталозі ARDIEM є рідкі формати з колагеном та тонкі плівки з глутатіоном.",
    "notes": [
      [
        "High Beauty",
        "Лінійка включає Biotin Collagen 5000 у порціях по 25 г і One Day Premium Super Collagen 12000 у форматі 50 мл."
      ],
      [
        "Hyper X Plus Up",
        "Для цієї версії з глутатіоном бренд вказує 30 плівок. Звертай увагу на повну назву версії поряд із Hyper X."
      ]
    ],
    "sources": [
      [
        "ARDIEM Korea",
        "https://ardiem.co.kr/"
      ]
    ]
  },
  "bb-lab": {
    "topic": "Порошковий колаген",
    "lead": "BB LAB — бренд Nutrione. У White Collagen низькомолекулярний рибний колаген поєднали з вітаміном C і персиковим смаком.",
    "notes": [
      [
        "Що означають 3 г на пакованні",
        "Це маса порошку в одному стіку разом з іншими інгредієнтами. В одній коробці White Collagen 30 стіків загальною масою 90 г."
      ],
      [
        "Що вказано на етикетці",
        "У складі корейської версії є порошок екстракту персика. У маркуванні алергенів Nutrione також зазначає молоко, персик і томат."
      ]
    ],
    "sources": [
      [
        "Nutrione · White Collagen",
        "https://www.nutrione.co.kr/item/dtl/1000642976"
      ]
    ]
  },
  "skinfood": {
    "topic": "Сонцезахисний догляд Berry Sun",
    "lead": "У лінійці Berry Sun від Skinfood є зволожувальний сонцезахисний крем Berry Moisturizing Sun Cream у форматі 50 мл.",
    "notes": [
      [
        "Як звірити назву",
        "У корейському каталозі серія називається 베리선. Шукай напис 베리 수분 선크림 і позначку 50 ml, щоб знайти зволожувальну версію."
      ],
      [
        "Коли наносити",
        "Skinfood рекомендує використовувати крем на останньому етапі догляду. Рівномірно розподіли його на відкритих ділянках шкіри."
      ]
    ],
    "sources": [
      [
        "Skinfood Korea · Berry Sun",
        "https://www.theskinfood.com/shop/shopbrand.html?mcode=001&scode=018&type=N&xcode=060"
      ]
    ]
  }
}
