import { Drill } from './features/drill/Drill'
import { AuthFlow } from './features/auth/AuthFlow'
import { AuthProvider, useAuth } from './features/auth/AuthContext'
import './App.css'

function AppGate() {
  const { accessToken, isReady, authRequired, authFlowEpoch } = useAuth()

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