import { BillingReturn } from './features/billing/BillingReturn'
import { PlansPage } from './features/billing/PlansPage'
import { ProfilePage } from './features/profile/ProfilePage'
import { Drill } from './features/drill/Drill'
import { AuthFlow } from './features/auth/AuthFlow'
import { AuthProvider, useAuth } from './features/auth/AuthContext'
import './App.css'

function AppGate() {
  const { accessToken, isReady, authRequired, authFlowEpoch } = useAuth()
  const path = window.location.pathname

  if (path === '/billing/return' || path.startsWith('/billing/return')) {
    return <BillingReturn />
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

  if (!isReady) {
    return <p className="auth-loading">Loading…</p>
  }

  if (!accessToken) {
    return <AuthFlow key={authFlowEpoch} />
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