import { useEffect, useState } from 'react'
import { BillingReturn } from './features/billing/BillingReturn'
import { PlansPage } from './features/billing/PlansPage'
import { ProfilePage } from './features/profile/ProfilePage'
import { Drill } from './features/drill/Drill'
import { AuthFlow } from './features/auth/AuthFlow'
import { AuthProvider, useAuth } from './features/auth/AuthContext'
import { LoadingScreen } from './components/LoadingScreen'
import { PublicHome } from './features/public/PublicHome'
import { PrivacyPage, TermsPage } from './features/public/LegalPages'
import { navigate } from './lib/navigate'
import './App.css'

function Redirect({ to }: { to: string }) {
  useEffect(() => {
    navigate(to)
  }, [to])
  return <LoadingScreen />
}

function useAppPathname() {
  const [path, setPath] = useState(() => window.location.pathname)
  useEffect(() => {
    const sync = () => setPath(window.location.pathname)
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])
  return path
}

function AppGate() {
  const { accessToken, isReady, authRequired, authFlowEpoch } = useAuth()
  const path = useAppPathname()
  const isBillingReturn = path === '/billing/return' || path.startsWith('/billing/return')

  if (path === '/privacy') {
    return <PrivacyPage />
  }
  if (path === '/terms') {
    return <TermsPage />
  }

  if (isBillingReturn) {
    return <BillingReturn />
  }

  if (path === '/') {
    return <PublicHome />
  }

  if (path === '/login') {
    if (authRequired && !isReady) {
      return <LoadingScreen />
    }
    if (authRequired && accessToken) {
      return <Redirect to="/practice" />
    }
    if (authRequired && !accessToken) {
      return <AuthFlow key={authFlowEpoch} />
    }
  }

  if (path === '/practice') {
    if (authRequired && !isReady) {
      return <LoadingScreen />
    }
    if (authRequired && !accessToken) {
      return <Redirect to="/login" />
    }
    return <Drill />
  }

  if (authRequired && !accessToken) {
    return <PublicHome />
  }

  if (authRequired && !isReady) {
    return <LoadingScreen />
  }

  if (path === '/plans') {
    return <PlansPage />
  }
  if (path === '/profile') {
    return <ProfilePage />
  }

  if (!authRequired) {
    return <Drill />
  }

  return <Drill />
}

function App() {
  return (
    <AuthProvider>
      <main className="app">
        <AppGate />
      </main>
    </AuthProvider>
  )
}

export default App
