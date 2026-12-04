import { createRoot } from 'react-dom/client'
import '@/styles/index.css'
import '@/styles/mobile.css'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist/wght-italic.css'
import '@fontsource-variable/geist-mono'
import App from '@/app/App'
import { RootProviders } from '@/app/providers/RootProviders'
import { applyTheme, getInitialTheme } from '@/shared/lib/theme'
import { registerPwa } from '@/pwa/register'

applyTheme(getInitialTheme())
registerPwa()

createRoot(document.getElementById('root')!).render(
  <RootProviders>
    <App />
  </RootProviders>,
)
