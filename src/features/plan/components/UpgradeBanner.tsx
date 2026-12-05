import { Link } from 'react-router-dom'
import baseBanner from '../../../assets/plans/base-banner.jpg'
import proBanner from '../../../assets/plans/pro-banner.jpg'
import { usePlan } from '../hooks/usePlan'
import { upgradeOffer } from '../upgradeOffer'

const ART = { base: baseBanner, pro: proBanner }

/** "Upgrade to Base/Pro" card in the account menu, shown only when the current plan is filling up. */
export function UpgradeBanner({ onNavigate }: { onNavigate?: () => void }) {
  const plan = usePlan().data
  const offer = plan ? upgradeOffer(plan) : null
  if (!offer) return null
  const title = offer.to === 'base' ? 'Upgrade to Base' : 'Upgrade to Pro'
  return (
    <Link
      to="/plan"
      onClick={onNavigate}
      className="relative flex min-h-[94px] items-center justify-between gap-3 overflow-hidden rounded-2xl bg-black p-4 text-white"
    >
      <img
        src={ART[offer.to]}
        alt=""
        className="absolute inset-0 h-full w-full object-cover opacity-85"
      />
      {/* darkens the artwork so the white text keeps AA contrast on its lighter parts */}
      <span className="absolute inset-0 bg-black/40" aria-hidden />
      <span className="relative flex min-w-0 flex-col gap-1">
        <span className="font-display text-[22px] leading-7 font-semibold">{title}</span>
        <span className="max-w-[16rem] text-sm font-semibold">
          Your orders are filling up the {offer.from} plan. Upgrade to get more!
        </span>
      </span>
      <span className="relative shrink-0 rounded-full border border-white/50 bg-white/20 px-4 py-2 text-sm font-semibold">
        Upgrade
      </span>
    </Link>
  )
}
