import { EnvelopeSimple, Phone } from '@phosphor-icons/react'
import { usePlan } from '../plan/hooks/usePlan'
import { useOnbLang } from './i18n'

/** Public support number (digits with country code), set at build time like the one on the forgot-password page. */
const SUPPORT_WHATSAPP = ((import.meta.env.VITE_SUPPORT_WHATSAPP as string | undefined) || '').replace(/\D/g, '')

const button =
  'flex min-h-11 items-center gap-2 rounded-xl border border-border bg-surface px-5 text-sm font-semibold break-all'

/** "Contact Us": support email (set by the admin) and phone (build setting). Nothing is shown when neither is set. */
export function ContactCard({ t }: { t: ReturnType<typeof useOnbLang>['t'] }) {
  const email = usePlan().data?.pay_to?.support_email
  if (!email && !SUPPORT_WHATSAPP) return null
  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-display text-lg">{t('help.contact')}</h2>
      <p className="text-sm text-muted">{t('help.contactNote')}</p>
      {email && (
        <a href={`mailto:${email}`} className={button}>
          <EnvelopeSimple size={24} aria-hidden />
          {email}
        </a>
      )}
      {SUPPORT_WHATSAPP && (
        <a href={`tel:+${SUPPORT_WHATSAPP}`} className={button}>
          <Phone size={24} aria-hidden />+{SUPPORT_WHATSAPP}
        </a>
      )}
    </section>
  )
}
