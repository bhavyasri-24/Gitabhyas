/** MSG91 widget identifier: country code, no + (e.g. 919876543210). */
export function toMsg91Identifier(phone: string): string {
  const s = phone.trim().replace(/[\s-]/g, '')
  if (/^\d{10}$/.test(s)) return `91${s}`
  if (s.startsWith('+')) return s.slice(1)
  if (/^91\d{10}$/.test(s)) return s
  if (/^\d{11,15}$/.test(s)) return s
  throw new Error('Invalid phone number.')
}