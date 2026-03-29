import { NavLink, Outlet } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useTheme } from '../ThemeContext'

const navItems = [
  { to: '/import', label: 'Import', icon: 'upload_file' },
  { to: '/brand-yoy', label: 'Brand YoY', icon: 'bar_chart' },
  { to: '/brand-trends', label: 'Brand Trends', icon: 'trending_up' },
  { to: '/market-share', label: 'Market Share', icon: 'pie_chart' },
  { to: '/promotions', label: 'Promotions', icon: 'sell' },
  { to: '/promo-interaction', label: 'Promo Interaction', icon: 'compare_arrows' },
]

export default function Layout() {
  const [status, setStatus] = useState(null)
  const [brandOpen, setBrandOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { logo, navLogo, name, themes, themeKey, setTheme } = useTheme()

  useEffect(() => {
    fetch('/api/status')
      .then(r => r.json())
      .then(setStatus)
      .catch(() => {})
  }, [])

  return (
    <div className="min-h-screen bg-[#f7f9fb]">
      {/* Fixed top nav bar */}
      <nav className="fixed top-0 left-0 right-0 h-16 bg-white border-b border-slate-200 shadow-sm z-50">
        <div className="flex items-center justify-between h-16 px-4 sm:px-6">
          <div className="flex items-center gap-4">
            {/* Mobile hamburger */}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-2 text-slate-500 hover:bg-slate-50 rounded-sm transition-colors active:scale-95"
            >
              <span className="material-symbols-outlined text-xl">menu</span>
            </button>

            {/* Brand selector + logo */}
            <div className="relative flex items-center gap-3">
              <button
                onClick={() => setBrandOpen(!brandOpen)}
                className="flex items-center gap-2 px-2 py-1.5 rounded-sm hover:bg-slate-50 transition-colors"
              >
                <img src={navLogo || logo} alt={name} className="h-10 w-auto" />
                <span className="material-symbols-outlined text-slate-400 text-base">expand_more</span>
              </button>
              {brandOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setBrandOpen(false)} />
                  <div className="absolute left-0 top-full mt-1 z-40 bg-white border border-slate-200 rounded-sm shadow-lg py-1 min-w-[200px]">
                    {themes.map(t => (
                      <button
                        key={t.key}
                        onClick={() => { setTheme(t.key); setBrandOpen(false) }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-slate-50 transition-colors ${
                          t.key === themeKey ? 'bg-brand-50 font-medium' : ''
                        }`}
                      >
                        <img src={t.logo} alt={t.name} className="h-7 w-auto" />
                        <span className="text-slate-900">{t.name}</span>
                        {t.key === themeKey && <span className="ml-auto text-brand-700 text-[10px] font-black uppercase tracking-widest">Active</span>}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <div className="hidden sm:block border-l border-slate-200 pl-3">
                <span className="font-headline text-sm font-extrabold text-slate-900 tracking-tight">Kroger Sales Reporter</span>
              </div>
            </div>
          </div>

          {/* Right side: status info */}
          {status && status.total_weeks > 0 && (
            <div className="text-right hidden lg:block">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                Data through: <span className="text-slate-900">{status.latest_week_label}</span>
                <span className="mx-2 text-slate-300">|</span>
                {status.total_weeks} weeks loaded
              </div>
              {status.current_week_date_range && (
                <div className="text-[10px] text-slate-400">{status.current_week_date_range}</div>
              )}
            </div>
          )}
        </div>
      </nav>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setSidebarOpen(false)}>
          <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-sm" />
        </div>
      )}

      {/* Sidebar */}
      <aside className={`fixed top-16 left-0 bottom-0 w-64 bg-slate-50/80 backdrop-blur-md border-r border-slate-200 z-40 flex flex-col transition-transform duration-300 ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}>
        <div className="flex flex-col py-6 px-4 h-full">
          <div className="mb-6 px-2">
            <p className="font-headline font-bold text-slate-900 text-sm">Analytics Engine</p>
            <p className="text-[10px] font-medium uppercase tracking-widest text-slate-400">Precision Curator v1.0</p>
          </div>

          <nav className="flex flex-col gap-1 flex-1">
            {navItems.map(({ to, label, icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-2.5 rounded-sm text-[11px] font-bold uppercase tracking-[0.15em] transition-all hover:translate-x-1 cursor-pointer select-none ${
                    isActive
                      ? 'bg-white text-brand-700 shadow-sm border border-slate-100'
                      : 'text-slate-500 hover:text-brand-700 hover:bg-slate-200/50'
                  }`
                }
              >
                <span className="material-symbols-outlined text-lg">{icon}</span>
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="mt-auto pt-4 border-t border-slate-200/50">
            {status && status.total_weeks > 0 && (
              <div className="px-2 py-2 text-[10px] text-slate-400">
                <span className="font-bold uppercase tracking-widest">Status</span>
                <p className="mt-1">{status.total_weeks} weeks loaded</p>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="pt-16 lg:ml-64 min-h-screen transition-all duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-8">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 shadow-sm z-50 lg:hidden">
        <div className="flex justify-around items-center h-16 px-2">
          {navItems.slice(0, 5).map(({ to, label, icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-1 py-1 ${
                  isActive ? 'text-brand-700' : 'text-slate-400'
                }`
              }
            >
              <span className="material-symbols-outlined text-xl">{icon}</span>
              <span className="text-[8px] font-bold uppercase tracking-tighter">{label.split(' ')[0]}</span>
            </NavLink>
          ))}
          <NavLink
            to="/promo-interaction"
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-1 py-1 ${
                isActive ? 'text-brand-700' : 'text-slate-400'
              }`
            }
          >
            <span className="material-symbols-outlined text-xl">compare_arrows</span>
            <span className="text-[8px] font-bold uppercase tracking-tighter">Promo</span>
          </NavLink>
        </div>
      </nav>
    </div>
  )
}
