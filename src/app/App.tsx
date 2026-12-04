import { BrowserRouter } from 'react-router'
import { AuthProvider } from '@/features/auth'
import { AppRoutes } from '@/app/router/AppRoutes'
import { useVisualViewport } from '@/app/useVisualViewport'

export default function App() {
  useVisualViewport()

  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  )
}
