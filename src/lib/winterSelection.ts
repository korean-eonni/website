/**
 * «Зимова добірка» — товари, які погодила власниця (05.12.2026).
 * Відкривається лише кнопкою «Зимова добірка» на головному постері WINTER GLOW
 * (/catalog?winter=1); окремих вкладок чи пунктів меню для неї немає.
 */
export const WINTER_SELECTION_IDS: ReadonlySet<string> = new Set([
  // Основа — з каруселі «Зимова SOS-добірка» (04.12)
  "medicube-hyaluronic-moisturizing-capsule-30", // Medicube, Hyaluronic Moisturizing Capsule Cream
  "medicube-exosome-cica-cream-відновлюваль-10", // Medicube, Exosome Cica Cream
  "medicube-pdrn-lip-sleeping-mask-нічна-ма-43", // Medicube, PDRN Lip Sleeping Mask
  "medicube-collagen-night-wrapping-mask-ні-49", // Medicube, Collagen Night Wrapping Mask
  "unove-glow-hand-cream-rosy-aura-парфумов-133", // UNOVE, Glow Hand Cream Rosy Aura
  // Обличчя: зволоження та бар'єр
  "f23f0ef0-d677-462c-b87e-ccc504c7dfdb", // Torriden, Dive-In Set
  "torriden-dive-in-low-molecular-hyaluroni-120", // Torriden, Dive-In Low Molecular Hyaluronic Acid Cream
  "medicube-hyaluronic-ceramide-jelly-cream-29", // Medicube, Hyaluronic Ceramide Jelly Cream
  "medicube-pdrn-pink-hyaluronic-moisturizi-52", // Medicube, PDRN Pink Hyaluronic Moisturizing Cream
  "medicube-pdrn-pink-hyaluronic-moisturizi-92", // Medicube, PDRN Pink Hyaluronic Moisturizing Cream mini
  "medicube-pdrn-hydrating-gel-cleanser-гел-47", // Medicube, PDRN Hydrating Gel Cleanser
  "medicube-pdrn-pink-collagen-volume-multi-100", // Medicube, PDRN Pink Collagen Volume Multi Balm
  "torriden-solid-in-ceramide-lip-essence-е-123", // Torriden, Solid-In Ceramide Lip Essence
  "bioheal-boh-probioderm-collagen-remodeli-134", // BioHeal BOH, Probioderm Collagen Remodeling Serum Gel Mask
  "unove-water-essence-mist-двофазний-міст--126", // UNOVE, Water Essence Mist
  "unove-water-essence-mist-двофазний-міст--127", // UNOVE, Water Essence Mist
  // Ще зволоження, педи, маски, губи, очі, руки, волосся, SPF
  "torriden-dive-in-low-molecular-hyaluroni-121", // Torriden, Dive-In Low Molecular Hyaluronic Acid Serum
  "torriden-dive-in-low-molecular-hyaluroni-119", // Torriden, Dive-In Low Molecular Hyaluronic Acid Toner
  "medicube-hyaluronic-multi-peptide-serum--18", // Medicube, Hyaluronic Multi Peptide Serum
  "medicube-pdrn-pink-niacinamide-milky-ton-2", // Medicube, PDRN Pink Niacinamide Milky Toner
  "medicube-collagen-glow-booster-milk-seru-67", // Medicube, Collagen Glow Booster Milk Serum
  "mediheal-hyaluronate-toner-pad-тонер-пад-111", // 100+100 педів Mediheal, Hyaluronate Toner Pad
  "mediheal-collagen-ampoule-pad-антивікові-109", // 100+100 педів Mediheal, Collagen Ampoule Pad
  "medicube-exosome-cica-calming-pad-заспок-9", // Medicube, Exosome Cica Calming Pad
  "medicube-exosome-cica-calming-pad-заспок-79", // Medicube, Exosome Cica Calming Pad
  "medicube-collagen-milk-toning-wrapping-m-74", // Medicube, Collagen Milk Toning Wrapping Mask
  "medicube-deep-peptide-radiance-mask-анти-41", // Medicube, Deep Peptide Radiance Mask
  "9f202dbb-970c-457c-b9cd-2487d5cfc28d", // Medicube, Hyaluronic Multi Peptide Serum Mask
  "medicube-pdrn-pink-collagen-gel-mask-pdr-4", // Medicube, PDRN Pink Collagen Gel Mask
  "torriden-cellmazing-lip-essence-есенція--122", // Torriden, Cellmazing Lip Essence
  "bioheal-boh-probioderm-collagen-remodeli-135", // BioHeal BOH, Probioderm Collagen Remodeling Eye Patch
  "unove-glow-hand-wash-rosy-aura-парфумова-132", // UNOVE, Glow Hand Wash Rosy Aura
  "unove-silk-oil-essence-warm-petals-олійн-131", // UNOVE, Silk Oil Essence Warm Petals
  "unove-deep-damage-repair-shampoo-шампунь-128", // UNOVE, Deep Damage Repair Shampoo
  "skinfood-berry-moisture-sun-cream-spf50--137", // Skinfood, Berry Moisture Sun Cream SPF50+ PA++++
  // Педи, другий SPF, тонер
  "medicube-pdrn-pink-collagen-toning-gel-t-6", // Medicube, PDRN Pink Collagen Toning Gel Toner Pad
  "medicube-pdrn-pink-collagen-bubble-serum-148", // Medicube, PDRN Pink Collagen Bubble Serum + Toning Gel Toner Pad
  "mediheal-madecassoside-blemish-pad-заспо-112", // 100+100 педів Mediheal, Madecassoside Blemish Pad
  "mediheal-pdrn-lifting-pad-ліфтинг-пади-з-113", // 100+100 педів Mediheal, PDRN Lifting Pad
  "4cc8ea60-e973-49af-99c9-69f10f95947c", // Medicube, Zero Pore Pad Mild
  "bioheal-boh-probioderm-collagen-essence--136", // BioHeal BOH, Probioderm Collagen Essence Sun Cream SPF50+ PA++++
  "medicube-pdrn-pink-cica-soothing-toner-з-16", // Medicube, PDRN Pink Cica Soothing Toner
  // Есенція, маски, патчі, аксесуари
  "vt-cosmetics-pdrn-essence-100-веганська--118", // VT Cosmetics, PDRN Essence 100
  "medicube-red-centella-mask-заспокійлива--90", // Medicube, Red Centella Mask
  "medicube-super-cica-daily-quick-mask-екс-27", // Medicube, Super Cica Daily Quick Mask
  "medicube-collagen-lifting-mask-тканинна--26", // Medicube, Collagen Lifting Mask
  "c4c01cd1-cff1-49dc-b98d-01fea1f5d274", // Medicube, PDRN Pink Peptide Serum Mask
  "medicube-pdrn-pink-caffeine-collagen-eye-98", // Medicube, PDRN Pink Caffeine Collagen Eye Patch
  "medicube-jelly-brush-силіконова-лопатка--93", // Medicube, Jelly Brush
  "medicube-skinpack-cotton-pads-преміальні-15", // Medicube, Skinpack Cotton Pads
  // Пінка
  "medicube-pdrn-pink-niacinamide-whip-clea-1", // Medicube, PDRN Pink Niacinamide Whip Cleanser
  // Ретинол (сезон — осінь–весна)
  "medicube-deep-vita-a-retinol-serum-антив-66", // Medicube, Deep Vita A Retinol Serum
  "medicube-pdrn-pink-collagen-bubble-serum-73", // Medicube, PDRN Pink Collagen Bubble Serum
  "medicube-pdrn-pink-collagen-exosome-shot-65", // Medicube, PDRN Pink Collagen Exosome Shot 2000
  "medicube-pdrn-pink-collagen-exosome-shot-7", // Medicube, PDRN Pink Collagen Exosome Shot 7500
  "mediheal-retinol-collagen-eye-patch-гідр-116", // 60+60 патчів Mediheal, Retinol Collagen Eye Patch
  "medicube-pdrn-pink-peptide-eye-cream-ант-8", // Medicube, PDRN Pink Peptide Eye Cream
  "e17f21ba-490f-4241-a830-32381d4579c9", // Medicube, PDRN Collagen Gua Sha Neck Wrinkle Cream
])
