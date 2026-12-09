/**
 * Vart "Starta piloten" leder: ett mejl till adressen i NEXT_PUBLIC_CONTACT_EMAIL
 * om den är satt, annars bokningsformuläret på sajten (/start#boka).
 */
export function pilotHref(auditName: string) {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim()
  if (!email || !email.includes('@')) return '/start#boka'
  const subject = `30 dagars pilot: ${auditName}`
  const body = `Hej!\n\nVi har läst samtalsrevisionen "${auditName}" och vill gå vidare med en pilot på 30 dagar.\n\n`
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
