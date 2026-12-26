import { normalizePhone, phoneError } from './phone'

export const messageId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function validateMessage(data: { name: string; phone: string; message: string }) {
  const name = data.name.trim()
  const message = data.message.trim()
  const phone = data.phone.trim()
  if (!name || name.length > 100 || /[\r\n]/.test(name)) return { error: 'Вкажіть ім’я (до 100 символів).' }
  if (!/^\+?[\d\s()-]+$/.test(phone) || !/^(?:380|80|0)?[1-9]\d{8}$/.test(phone.replace(/\D/g, '')) || phoneError(phone)) {
    return { error: 'Перевірте мобільний номер. Наприклад, 067 123 45 67.' }
  }
  if (!message || message.length > 3000) return { error: 'Напишіть повідомлення (до 3 000 символів).' }
  return { name, phone: normalizePhone(phone), message }
}

export type SiteMessage = {
  id: string
  name: string
  phone: string
  message: string
  created_at: string
  read_at: string | null
}
