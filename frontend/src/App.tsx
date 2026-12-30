import { useEffect, useState } from 'react'
import { BillingReturn } from './features/billing/BillingReturn'
import { PlansPage } from './features/billing/PlansPage'
import { ProfilePage } from './features/profile/ProfilePage'
import { Drill } from './features/drill/Drill'
import { AuthFlow } from './features/auth/AuthFlow'
import { AuthProvider, useAuth } from './features/auth/AuthContext'
import { MeProvider } from './hooks/useMe'
import { LoadingScreen } from './components/LoadingScreen'
import { PublicHome } from './features/public/PublicHome'
import { PublicContactPage } from './features/public/PublicContactPage'
import { PublicPlansPage } from './features/public/PublicPlansPage'
import { PrivacyPage, TermsPage } from './features/public/LegalPages'
import { navigate } from './lib/navigate'
import { pathAfterAuth, setPlansAfterAuth } from './lib/checkoutIntent'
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

  if (path === '/pricing') {
    return <Redirect to="/plans" />
  }

  if (path === '/privacy') {
    return <PrivacyPage />
  }
  if (path === '/terms') {
    return <TermsPage />
  }

  if (isBillingReturn) {
    return <BillingReturn />
  }

  const signedIn = authRequired && Boolean(accessToken) && isReady
  const sessionLoading = authRequired && Boolean(accessToken) && !isReady

  if (path === '/') {
    if (sessionLoading) {
      return <LoadingScreen />
    }
    if (signedIn) {
      return <Redirect to="/practice" />
    }
    return <PublicHome />
  }

  if (path === '/contact') {
    return <PublicContactPage />
  }

  if (path === '/plans') {
    if (authRequired && accessToken && isReady) {
      return <PlansPage />
    }
    return <PublicPlansPage />
  }

  if (path === '/login') {
    if (new URLSearchParams(window.location.search).get('next') === 'plans') {
      setPlansAfterAuth()
    }
    if (authRequired && !isReady) {
      return <LoadingScreen />
    }
    if (authRequired && accessToken) {
      return <Redirect to={pathAfterAuth()} />
    }
    if (authRequired && !accessToken) {
      return <AuthFlow key={authFlowEpoch} />
    }
    return <Redirect to="/" />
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

  if (path === '/profile') {
    if (authRequired && !isReady) {
      return <LoadingScreen />
    }
    if (authRequired && !accessToken) {
      return <Redirect to="/login" />
    }
    return <ProfilePage />
  }

  if (!authRequired) {
    return <Drill />
  }

  if (signedIn) {
    return <Redirect to="/practice" />
  }

  return <PublicHome />
}

function App() {
  return (
    <AuthProvider>
      <MeProvider>
        <main className="app">
          <AppGate />
        </main>
      </MeProvider>
    </AuthProvider>
  )
}

export default App