/** Chrome fires `beforeinstallprompt` once, early; keep it so the Get set up page can offer "Add to home screen" later. */
interface InstallEvent extends Event {
  prompt: () => Promise<void>
}

let saved: InstallEvent | null = null

export function listenForInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    saved = e as InstallEvent
  })
  window.addEventListener('appinstalled', () => {
    saved = null
  })
}

export const canPromptInstall = (): boolean => saved !== null
export const isInstalled = (): boolean => window.matchMedia('(display-mode: standalone)').matches
export const isIphone = (): boolean => /iphone|ipad|ipod/i.test(navigator.userAgent)

export async function promptInstall(): Promise<void> {
  const e = saved
  saved = null
  if (e) await e.prompt()
}
