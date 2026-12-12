import { useParams } from 'react-router-dom'
import { ForgotCodeFlow } from '../../auth/ForgotCodeFlow'
import { StoreShell } from '../StorefrontLayout'
import { tp } from '../i18nPages'
import { storefrontPath } from '../paths'

export function StoreForgotPage() {
  const { slug = '' } = useParams()
  return (
    <StoreShell title={tp('forgot.title')}>
      <ForgotCodeFlow doneTo={storefrontPath(slug, 'account')} />
    </StoreShell>
  )
}
