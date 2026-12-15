import { useEffect, useState } from 'react'
import './App.css'

const apiBase = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

function App() {
  const [health, setHealth] = useState<string>('checking…')
  const [healthError, setHealthError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch(`${apiBase}/health`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((body: { ok?: boolean }) => {
        if (!cancelled) {
          setHealth(body.ok ? 'API ok' : JSON.stringify(body))
          setHealthError(null)
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setHealthError(err.message)
          setHealth('unreachable')
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <main className="shell">
      <h1>Gitabhyas</h1>
      <p className="tagline">Bhagavad Gita recitation practice — greenfield UI.</p>
      <section className="status">
        <p>
          API (<code>{apiBase}</code>): <strong>{health}</strong>
        </p>
        {healthError ? (
          <p className="hint">
            Start backend: <code>cd backend && uv run uvicorn app.main:app --reload --port 8000</code>
            <br />
            Error: {healthError}
          </p>
        ) : null}
      </section>
      <p className="hint">
        Dev: Vite on port <strong>5173</strong> · API on <strong>8000</strong> (see <code>VITE_API_URL</code> in{' '}
        <code>.env</code>).
      </p>
    </main>
  )
}

export default App