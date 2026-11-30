import { Link } from 'react-router-dom'
import { useOnbLang } from './i18n'
import { useOnboarding } from './useOnboarding'

/** For empty screens: a link to the next set-up step, shown only while set-up is not finished. */
export function NextStepLink() {
  const onboarding = useOnboarding()
  const { t } = useOnbLang()
  if (!onboarding?.next) return null
  return (
    <Link to="/more/start" className="min-h-11 font-medium underline underline-offset-4">
      {t('next.link', { step: t(`step.${onboarding.next.id}`) })}
    </Link>
  )
}
