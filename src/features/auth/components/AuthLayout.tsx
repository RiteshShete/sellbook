import type { ReactNode } from 'react'
import loginBg from '../../../assets/login/login-bg.png'
import logo from '../../../assets/login/sellbook-logo.png'

interface AuthLayoutProps {
  /** Page title under the logo (e.g. "Create your shop"). Without one, "Sellbook" is the page heading. */
  title?: string
  intro?: string
  /** The strip under the card: the link to the other auth screen. */
  footer: ReactNode
  children: ReactNode
}

/** Figma 820:598 / 820:634 / 820:680: photo, a gradient card with the logo, and a link strip under it. */
export function AuthLayout({ title, intro, footer, children }: AuthLayoutProps) {
  const Brand = title ? 'p' : 'h1'
  return (
    <div className="relative min-h-dvh overflow-hidden bg-gradient-to-b from-login-from to-login-to">
      {/* Figma: photo is 470x940, centred, starting 114px above the top. Grows only to keep covering. */}
      <img
        src={loginBg}
        alt=""
        aria-hidden
        className="pointer-events-none absolute top-[-114px] left-1/2 h-[max(940px,calc(100%+114px))] w-[max(470px,100%)] max-w-none -translate-x-1/2 object-cover"
      />
      <main className="relative mx-auto flex min-h-dvh max-w-sm flex-col justify-end px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(4rem,env(safe-area-inset-bottom))]">
        <div className="rounded-[18px] bg-gradient-to-b from-white from-86% to-auth-strip">
          <div className="flex flex-col gap-6 rounded-[18px] bg-gradient-to-t from-white via-auth-card-mid to-auth-card-top px-4 py-5 shadow-[0_0_4px_1px_rgb(0_0_0/0.25)]">
            <div className="-mb-3 flex items-center justify-center gap-1.5">
              <img src={logo} alt="" className="size-14 drop-shadow-[3px_4px_7px_rgb(0_0_0/0.16)]" />
              <Brand className="font-display text-[32px] leading-none text-auth-brand">Sellbook</Brand>
            </div>
            {title && (
              <div className="flex flex-col gap-0.5">
                <h1 className="font-display text-lg">{title}</h1>
                {intro && <p className="text-sm text-muted">{intro}</p>}
              </div>
            )}
            {children}
          </div>
          <div className="flex min-h-11 items-center justify-center px-4 text-sm text-muted">{footer}</div>
        </div>
      </main>
    </div>
  )
}

/** The link in the strip: bold, ink. */
export const authFooterLink = 'inline-flex min-h-11 items-center font-bold text-text'
