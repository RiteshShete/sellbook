// Edge Function: emails an invite code to the person who asked for it (request_shop_invite, via pg_net).
//
// Called by the database with a shared secret, never by the app. No database access and no service key:
// the payload carries everything.
//
// Secrets (supabase secrets set ...):
//   INVITE_SECRET  same value as the Vault secret "invite_mail_secret"
//   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM (optional)  same as notify-admin
//   APP_URL        e.g. https://riteshshete.github.io/sellbook
import nodemailer from 'npm:nodemailer@6.9.16'
import { safeEqual } from '../notify-admin/mail.ts'
import { buildMail, parsePayload } from './mail.ts'

const env = (name: string) => Deno.env.get(name) ?? ''

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 })

  const secret = env('INVITE_SECRET')
  if (!secret || !safeEqual(req.headers.get('x-invite-secret') ?? '', secret)) {
    return new Response('forbidden', { status: 403 })
  }

  const payload = parsePayload(await req.json().catch(() => null))
  if (!payload) return new Response('bad payload', { status: 400 })
  if (!env('SMTP_HOST')) return new Response('mail is not configured', { status: 500 })

  const port = Number(env('SMTP_PORT') || 465)
  const user = env('SMTP_USER')
  try {
    const transport = nodemailer.createTransport({
      host: env('SMTP_HOST'),
      port,
      secure: port === 465,
      auth: user ? { user, pass: env('SMTP_PASS') } : undefined,
    })
    await transport.sendMail({ from: env('MAIL_FROM') || user, to: payload.email, ...buildMail(payload, env('APP_URL')) })
    return new Response('sent')
  } catch (e) {
    // The code stays valid; the person can ask again after a minute.
    console.error('send-invite: send failed', e instanceof Error ? e.message : e)
    return new Response('send failed', { status: 502 })
  }
})
