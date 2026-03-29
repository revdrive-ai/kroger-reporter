import { useState } from 'react'
import { useTheme } from '../ThemeContext'

const PASS_HASH = '0e4b76642cc52c56af4352d672e7ada2c59fd99880945a3e30bc95d76f215c53'

async function sha256(message) {
  const msgBuffer = new TextEncoder().encode(message)
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

export default function PasswordGate({ children }) {
  const { logo, name } = useTheme()
  const [authed, setAuthed] = useState(() => sessionStorage.getItem('kr_auth') === '1')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(false)
  const [checking, setChecking] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setChecking(true)
    setError(false)
    const hash = await sha256(password.trim())
    if (hash === PASS_HASH) {
      sessionStorage.setItem('kr_auth', '1')
      setAuthed(true)
    } else {
      setError(true)
      setPassword('')
    }
    setChecking(false)
  }

  if (authed) return children

  return (
    <div className="min-h-screen bg-[#f7f9fb] flex items-center justify-center">
      <div className="bg-white rounded-sm border border-slate-200 shadow-lg p-8 w-full max-w-sm">
        <div className="flex flex-col items-center mb-6">
          <img
            src={logo}
            alt={name}
            className="h-14 w-auto mb-4"
          />
          <div className="bg-brand-700 rounded-sm p-3 mb-3">
            <span className="material-symbols-outlined text-white text-2xl">lock</span>
          </div>
          <h1 className="font-headline text-xl font-extrabold tracking-tight text-slate-900">Kroger Sales Reporter</h1>
          <p className="text-sm text-slate-500 mt-1">Enter password to continue</p>
        </div>
        <form onSubmit={handleSubmit}>
          <input
            type="password"
            value={password}
            onChange={e => { setPassword(e.target.value); setError(false) }}
            placeholder="Password"
            autoFocus
            className={`w-full border rounded-sm px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400 ${
              error ? 'border-red-400 bg-red-50' : 'border-slate-200'
            }`}
          />
          {error && (
            <p className="text-red-600 text-xs mt-2">Incorrect password. Please try again.</p>
          )}
          <button
            type="submit"
            disabled={checking || !password.trim()}
            className="w-full mt-4 bg-brand-700 text-white rounded-sm px-4 py-2.5 font-bold text-xs uppercase tracking-widest hover:bg-brand-800 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {checking ? 'Checking...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  )
}
