import { BottomSheet } from '../../components/ui'
import { AccountFooter, MoreLinks } from './MoreLinks'
import { ProfileHeader } from './ProfileHeader'

/** The account menu sheet (Figma 822:751). Loaded only when opened, so its icons stay out of the main bundle. */
export function ProfileDrawer({ onClose }: { onClose: () => void }) {
  return (
    <BottomSheet open onClose={onClose} title="Account" grabber>
      <div className="flex flex-col gap-7">
        <ProfileHeader />
        <MoreLinks onNavigate={onClose} />
        <AccountFooter />
      </div>
    </BottomSheet>
  )
}
