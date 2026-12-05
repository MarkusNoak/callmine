import 'server-only'

/** Om mejl kan skickas: Resend är kopplat. */
export const isMailConfigured = () => Boolean(process.env.RESEND_API_KEY)

/**
 * Skickar ett mejl via Resend, samma tjänst som veckorapporten och
 * demoförfrågningarna använder. Returnerar false om mejl inte är kopplat
 * eller om Resend svarar med fel.
 */
export async function sendMail(mail: { to: string | string[]; subject: string; text: string; html?: string; from?: string }) {
  const key = process.env.RESEND_API_KEY
  if (!key) return false
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: mail.from || process.env.MAIL_FROM || process.env.REPORT_FROM || 'Callmine <onboarding@resend.dev>',
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      ...(mail.html && { html: mail.html }),
    }),
  }).catch(() => null)
  return Boolean(res?.ok)
}
