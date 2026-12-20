import { randomBytes } from 'node:crypto'

export const dynamic = 'force-dynamic'

// Standalone page without storefront analytics. Only the final POST consumes the link.
export function GET() {
  const nonce = randomBytes(18).toString('base64')
  return new Response(`<!doctype html><html lang="uk"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Встановлення пароля · eonni</title>
<style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0;background:#e2f9ff;color:#23233e;font:16px/1.5 Arial,sans-serif;min-height:100dvh;display:grid;place-items:center;padding:16px}
main{border-radius:24px;width:min(100%,440px);background:white;padding:clamp(22px,5vw,38px);box-shadow:0 10px 35px #24236612}
a{color:#4348ae}h1{font-size:25px;line-height:1.25}label{display:block;margin-top:16px}input,button{font:inherit;width:100%;padding:13px;border:1px solid #aaaaba;border-radius:10px;margin-top:6px}
button{background:#4348ae;color:white;border:0;font-weight:bold;cursor:pointer;margin-top:24px}button:disabled{opacity:.6}
small{display:block;color:#545470;margin-top:6px}#error{color:#a22546}strong{font-size:24px;color:#4348ae}
</style></head><body><main>
<strong>eonni</strong><h1>Створіть пароль</h1>
<form id="form" method="post" hidden>
<label>Новий пароль<input type="password" id="password" minlength="8" maxlength="72" autocomplete="new-password" required></label>
<small>Щонайменше 8 символів</small>
<label>Повторіть пароль<input type="password" id="repeat" autocomplete="new-password" required></label>
<button type="submit">Завершити реєстрацію</button></form>
<p role="alert" id="error"></p><noscript>Увімкніть JavaScript для завершення реєстрації.</noscript>
<a href="/account">Перейти до входу</a> · <a href="/account?register=1">Нове посилання</a>
<script nonce="${nonce}">
const token=location.hash.slice(1)
history.replaceState(null,'',location.pathname)
const form=document.querySelector('form'), error=document.querySelector('#error'), button=document.querySelector('button')
if(/^[a-f0-9]{64}$/.test(token)) form.hidden=false
else error.textContent='Відкрийте посилання з листа або отримайте нове.'
form.onsubmit=async event=>{
 event.preventDefault()
 const password=document.querySelector('#password').value
 if(password!==document.querySelector('#repeat').value){error.textContent='Паролі не збігаються.';return}
 error.textContent=''
 button.disabled=true
 try {
   const response=await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,password})})
   const data=await response.json()
   if(response.ok&&data.success){location.replace('/account?registered=1');return}
   if(response.status===410) form.hidden=true
   error.textContent=data.error || 'Спробуйте ще раз.'
 }catch{error.textContent='Перевірте з’єднання та спробуйте ще раз.'}
 finally{button.disabled=false}
}
</script></main></body></html>`, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'`,
    },
  })
}
