import type { ReactNode } from 'react'

/**
 * The small ringed label on the account screens (Figma 822:751): "PRO MEMBER", "Recommended" (gradient with a green
 * ring) and "Basic" (orange tint). `sm` is the size used on a plan card.
 */
export function PlanPill({
  kind = 'gradient',
  size = 'md',
  children,
}: {
  kind?: 'gradient' | 'basic'
  size?: 'md' | 'sm'
  children: ReactNode
}) {
  const look =
    kind === 'basic' ? 'border-plan-basic bg-plan-basic/15' : 'border-member-ring bg-[image:var(--pill-gradient)]'
  const box = size === 'md' ? 'h-8 rounded-2xl border-2 px-2' : 'h-[25px] rounded-xl border-[1.5px] px-2'
  return (
    <span className={`inline-flex shrink-0 items-center justify-center text-sm font-semibold text-text ${box} ${look}`}>
      {children}
    </span>
  )
}
