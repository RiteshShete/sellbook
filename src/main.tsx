import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { EnvErrorScreen } from './app/EnvErrorScreen'
import { ErrorBoundary } from './app/ErrorBoundary'
import { Providers } from './app/providers'
import { router } from './app/router'
import { listenForInstallPrompt } from './lib/installPrompt'
import { parseEnv } from './lib/env'
import '@fontsource/hanken-grotesk/400.css'
import '@fontsource/hanken-grotesk/500.css'
import '@fontsource/hanken-grotesk/600.css'
import '@fontsource/hanken-grotesk/700.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import './index.css'

const rootEl = document.getElementById('root')
if (!rootEl) throw new Error('Root element #root not found')

listenForInstallPrompt()
const envResult = parseEnv(import.meta.env)

createRoot(rootEl).render(
  <StrictMode>
    <ErrorBoundary>
      {envResult.ok ? (
        <Providers env={envResult.env}>
          <RouterProvider router={router} />
        </Providers>
      ) : (
        <EnvErrorScreen problems={envResult.problems} />
      )}
    </ErrorBoundary>
  </StrictMode>,
)
