/**
 * Pure parts of the "your invite code" email. No Deno or npm imports, so the same file runs in the Edge Function
 * and in the app's unit tests (src/features/admin/inviteMail.test.ts).
 */

export interface InvitePayload {
  email: string
  code: string
}

/** The database's JSON, checked field by field; null = not something we sent. */
export function parsePayload(input: unknown): InvitePayload | null {
  if (typeof input !== 'object' || input === null) return null
  // Narrowed to a non-null object above; every field is checked before use.
  const { email, code } = input as Record<string, unknown>
  if (typeof email !== 'string' || email.length > 320 || !/^[^\s@,;<>]+@[^\s@,;<>]+$/.test(email)) return null
  if (typeof code !== 'string' || !/^[A-Za-z0-9]{10}$/.test(code)) return null
  return { email, code }
}

/**
 * The email. An email cannot run a "copy" button, so the code is large, in its own box, easy to long-press or
 * double-tap, and the button opens the set-up page with the code already filled in (nothing to paste).
 */
export function buildMail(p: InvitePayload, appUrl: string): { subject: string; text: string; html: string } {
  const link = `${appUrl.replace(/\/+$/, '')}/create-shop?code=${p.code}`
  return {
    subject: 'Your Sellbook invite code',
    text: [
      'Your invite code to set up your online shop:',
      '',
      p.code,
      '',
      `Open the set-up page with the code filled in: ${link}`,
      '',
      'The code works once and expires in 7 days. If you did not ask for it, ignore this email.',
    ].join('\n'),
    html:
      `<p>Your invite code to set up your online shop:</p>` +
      `<p style="font-family:monospace;font-size:28px;letter-spacing:3px;font-weight:bold;background:#f3efe6;` +
      `padding:12px 16px;display:inline-block;border-radius:8px;user-select:all">${p.code}</p>` +
      `<p>Tap and hold the code to copy it, or use the button:</p>` +
      `<p><a href="${link}" style="background:#0f766e;color:#fff;padding:12px 20px;border-radius:12px;` +
      `text-decoration:none;display:inline-block">Open set-up page</a></p>` +
      `<p style="color:#666;font-size:13px">The code works once and expires in 7 days. If you did not ask for it, ignore this email.</p>`,
  }
}
