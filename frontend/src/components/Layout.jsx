import { NavLink, Outlet } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Upload, BarChart3, PieChart, TrendingUp, Tag, ArrowLeftRight, ChevronDown } from 'lucide-react'
import { useTheme } from '../ThemeContext'

const navItems = [
  { to: '/import', label: 'Import', icon: Upload },
  { to: '/brand-yoy', label: 'Brand YoY', icon: BarChart3 },
  { to: '/brand-trends', label: 'Brand Trends', icon: TrendingUp },
  { to: '/market-share', label: 'Market Share', icon: PieChart },
  { to: '/promotions', label: 'Promotions', icon: Tag },
  { to: '/promo-interaction', label: 'Promo Interaction', icon: ArrowLeftRight },
]

export default function Layout() {
  const [status, setStatus] = useState(null)
  const [brandOpen, setBrandOpen] = useState(false)
  const { logo, navLogo, name, themes, themeKey, setTheme } = useTheme()

  useEffect(() => {
    fetch('/api/status')
      .then(r => r.json())
      .then(setStatus)
      .catch(() => {})
  }, [])

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top nav bar */}
      <nav className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-10">
              {/* Brand selector + logo */}
              <div className="relative flex items-center gap-3">
                <button
                  onClick={() => setBrandOpen(!brandOpen)}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-gray-100 transition-colors"
                >
                  <img src={navLogo || logo} alt={name} className="h-10 w-auto" />
                  <ChevronDown size={14} className="text-taupe-400" />
                </button>
                {brandOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setBrandOpen(false)} />
                    <div className="absolute left-0 top-full mt-1 z-40 bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-[200px]">
                      {themes.map(t => (
                        <button
                          key={t.key}
                          onClick={() => { setTheme(t.key); setBrandOpen(false) }}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-gray-50 transition-colors ${
                            t.key === themeKey ? 'bg-brand-50 font-medium' : ''
                          }`}
                        >
                          <img src={t.logo} alt={t.name} className="h-7 w-auto" />
                          <span className="text-taupe-900">{t.name}</span>
                          {t.key === themeKey && <span className="ml-auto text-brand-700 text-xs">Active</span>}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <div className="hidden sm:block border-l border-gray-200 pl-3">
                  <span className="text-sm font-semibold text-taupe-900 tracking-wide">Kroger Sales Reporter</span>
                </div>
              </div>

              {/* Nav links */}
              <div className="flex gap-0.5">
                {navItems.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                      `flex items-center gap-1.5 px-3 py-2 text-xs font-semibold uppercase tracking-wider transition-colors border-b-2 ${
                        isActive
                          ? 'border-brand-700 text-brand-700'
                          : 'border-transparent text-taupe-500 hover:text-brand-700 hover:border-brand-200'
                      }`
                    }
                  >
                    <Icon size={14} />
                    {label}
                  </NavLink>
                ))}
              </div>
            </div>

            {/* Status info */}
            {status && status.total_weeks > 0 && (
              <div className="text-right hidden lg:block">
                <div className="text-xs text-taupe-500">
                  Data through: <span className="text-taupe-900 font-medium">{status.latest_week_label}</span>
                  <span className="mx-2 text-gray-300">|</span>
                  {status.total_weeks} weeks loaded
                </div>
                {status.current_week_date_range && (
                  <div className="text-[11px] text-taupe-400">{status.current_week_date_range}</div>
                )}
              </div>
            )}
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Outlet />
      </main>
    </div>
  )
}
