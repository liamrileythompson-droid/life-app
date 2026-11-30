import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './styles.css'
import App from './App.tsx'
import { startUpdates } from './lib/pwa'
import { hasAuthResponse } from './sync/state'

// Ask the browser not to evict our offline data when space runs low.
navigator.storage?.persist?.().catch(() => {})

// iPhone doesn't resize the page for the on-screen keyboard, so sheets and
// screens would sit behind it. Track how much of the screen the keyboard
// covers and lift them above it (on Android this stays 0).
const vv = window.visualViewport
if (vv) {
  const update = () => {
    const covered = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
    document.documentElement.style.setProperty('--kb', `${Math.round(covered)}px`)
  }
  vv.addEventListener('resize', update)
  vv.addEventListener('scroll', update)
  update()
}

// Microsoft sign-in renews quietly in a hidden frame (or a popup) that loads this
// page. In that case just hand the result back to the app and don't start it.
const inAuthFrame = hasAuthResponse() && (window.parent !== window || !!window.opener)

if (inAuthFrame) {
  import('@azure/msal-browser/redirect-bridge').then((m) => m.broadcastResponseToMainFrame()).catch(() => {})
} else {
  startUpdates()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}
