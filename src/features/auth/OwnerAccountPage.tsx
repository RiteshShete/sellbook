import { Page } from '../../app/Page'
import { ProfileHeader } from '../settings/ProfileHeader'
import { ChangePasswordCard } from './ChangePasswordCard'
import { RecoveryEmailCard } from './RecoveryEmail'

/** Owner: sign-in details. The recovery email is what lets a forgotten password be reset by code. */
export function OwnerAccountPage() {
  return (
    <Page title="Account & security" back="/more">
      <div className="flex flex-col gap-4">
        <ProfileHeader showEmail />
        <RecoveryEmailCard />
        <ChangePasswordCard />
      </div>
    </Page>
  )
}
