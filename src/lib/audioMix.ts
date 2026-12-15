/**
 * 15.12.2026: звуки сайту (куля, сніжинки при додаванні в кошик, «подарунок
 * збережено») мають грати ПОВЕРХ музики, яку людина слухає в іншому застосунку,
 * а не зупиняти її. На iPhone (iOS 17+) це задає navigator.audioSession:
 * 16.12: «ambient» повністю глушив кулю, якщо iPhone у беззвучному режимі, — тому «playback»:
 * звук чути завжди (музика в іншому застосунку на цей час може ставати на паузу).
 */
export function mixWithOtherAudio(): void {
  try {
    const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession
    if (s && s.type !== 'playback') s.type = 'playback'
  } catch {
    /* браузер без цієї можливості */
  }
}
