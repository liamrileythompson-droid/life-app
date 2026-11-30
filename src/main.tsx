import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import './styles.css'
import App from './App.tsx'
import { startUpdates } from './lib/pwa'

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

startUpdates()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
