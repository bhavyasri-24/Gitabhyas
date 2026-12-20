/** MSG91 widget identifier: country code, no + (e.g. 919876543210). */
export function toMsg91Identifier(phone: string): string {
  const s = phone.trim().replace(/[\s-]/g, '')
  if (/^\d{10}$/.test(s)) return `91${s}`
  if (s.startsWith('+')) return s.slice(1)
  if (/^91\d{10}$/.test(s)) return s
  if (/^\d{11,15}$/.test(s)) return s
  throw new Error('Invalid phone number.')
}

/** Display like MSG91 popup: +91 ••••• 4210 */
export function maskPhoneForDisplay(phone: string): string {
  try {
    const digits = toMsg91Identifier(phone)
    if (digits.startsWith('91') && digits.length === 12) {
      return `+91 ••••• ${digits.slice(-4)}`
    }
    if (digits.length > 4) {
      return `+${digits.slice(0, -4).replace(/\d/g, '•')} ${digits.slice(-4)}`
    }
    return phone
  } catch {
    return phone
  }
}