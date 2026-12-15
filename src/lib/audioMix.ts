/**
 * 15.12.2026: звуки сайту (куля, сніжинки при додаванні в кошик, «подарунок
 * збережено») мають грати ПОВЕРХ музики, яку людина слухає в іншому застосунку,
 * а не зупиняти її. На iPhone (iOS 17+) це задає navigator.audioSession:
 * «ambient» — звук змішується з музикою (у беззвучному режимі звуки сайту не чути).
 */
export function mixWithOtherAudio(): void {
  try {
    const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession
    if (s && s.type !== 'ambient') s.type = 'ambient'
  } catch {
    /* браузер без цієї можливості */
  }
}
