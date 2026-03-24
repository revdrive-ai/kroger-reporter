import { NavLink, Outlet } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Upload, BarChart3, PieChart, TrendingUp, Tag, ArrowLeftRight } from 'lucide-react'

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

  useEffect(() => {
    fetch('/api/status')
      .then(r => r.json())
      .then(setStatus)
      .catch(() => {})
  }, [])

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-navy-800 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center gap-8">
              <h1 className="text-lg font-semibold tracking-tight">Kroger Sales Reporter</h1>
              <div className="flex gap-1">
                {navItems.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    className={({ isActive }) =>
                      `flex items-center gap-1.5 px-3 py-2 rounded text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-navy-600 text-white'
                          : 'text-navy-200 hover:bg-navy-700 hover:text-white'
                      }`
                    }
                  >
                    <Icon size={16} />
                    {label}
                  </NavLink>
                ))}
              </div>
            </div>
            {status && status.total_weeks > 0 && (
              <div className="text-sm text-navy-200 text-right">
                <div>
                  Data through: <span className="text-white font-medium">{status.latest_week_label}</span>
                  <span className="mx-2 text-navy-400">|</span>
                  {status.total_weeks} weeks loaded
                </div>
                {status.current_week_date_range && (
                  <div className="text-navy-300 text-xs">{status.current_week_date_range}</div>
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
