import { browserChoices, lifetime, off, privacyCookie, type Choices } from './visitMetrics'

export const privacyChange = 'eonni:privacy-change'

// A browser can revoke its own pending uploads without sending contact information.
const revokeKey = 'eonni:withdraw-ads'
const retryPrefix = 'eonni:pending-withdraw:'

export function withdrawalKey() {
  try {
    if (!browserChoices()?.ads) return null
    const key = localStorage.getItem(revokeKey) || crypto.randomUUID()
    localStorage.setItem(revokeKey, key)
    return key
  } catch { return null }
}

export function retryWithdrawals() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(retryPrefix)) continue
      void fetch('/api/ads/withdraw', { method:'POST', keepalive:true, referrerPolicy:'no-referrer',
        headers:{'Content-Type':'application/json'}, body:JSON.stringify({key:k.slice(retryPrefix.length)}),
      }).then(r => { if (r.ok) localStorage.removeItem(k) }).catch(() => {})
    }
  } catch {}
}

export function clearOptionalData(choice: Choices) {
  try {
    if (!choice.analytics) localStorage.removeItem('eonni:visit')
    if (!choice.ads) {
      const key = localStorage.getItem(revokeKey)
      if (key) {
        localStorage.setItem(retryPrefix + key, '1')
        localStorage.removeItem(revokeKey)
      }
      localStorage.removeItem('eonni_ad_attr')
      localStorage.removeItem('eonni_visit_src')
      sessionStorage.removeItem('eonni_visit_seen')
      for (const k of Object.keys(localStorage)) {
        if (/^eonni:ads-order:/.test(k)) localStorage.removeItem(k)
      }
    }
  } catch { /* The storefront works without browser storage. */ }
  try {
    for (const pair of document.cookie.split(';')) {
      const key = pair.trim().split('=')[0]
      if ((!choice.ads && /^(_gcl_|_fb[cp]$|_gac_)/.test(key)) ||
          (!choice.analytics && /^(_clck$|_clsk$)/.test(key)) ||
          (!(choice.analytics && choice.ads) && /^(_ga($|_)|_gid$|_gat)/.test(key))) {
        for (const domain of ['', '; Domain=' + location.hostname, '; Domain=eonni.com.ua']) {
          document.cookie = key + '=; Max-Age=0; Path=/' + domain
        }
      }
    }
  } catch {}
}

export function setChoices(choice: Choices) {
  const stamp = Date.now()
  try {
    const token = 'v1.' + Number(choice.analytics) + Number(choice.ads) + '.' + stamp
    document.cookie = privacyCookie + '=' + token + '; Path=/; Max-Age=' + lifetime + '; SameSite=Lax' +
      (location.protocol === 'https:' ? '; Secure' : '')
    const stored = browserChoices()
    if (stored?.time !== stamp || stored.analytics !== choice.analytics || stored.ads !== choice.ads) return false
  } catch { return false }
  clearOptionalData(browserChoices() || off)
  retryWithdrawals()
  // Notify other open storefront tabs. The cookie is the only source of permission.
  try { localStorage.setItem(privacyChange, String(stamp)) } catch {}
  window.dispatchEvent(new Event(privacyChange))
  return true
}
