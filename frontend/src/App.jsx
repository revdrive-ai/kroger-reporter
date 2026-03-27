import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ThemeProvider } from './ThemeContext'
import PasswordGate from './components/PasswordGate'
import Layout from './components/Layout'
import ImportPage from './components/ImportPage'
import BrandReport from './components/BrandReport'
import MarketShareReport from './components/MarketShareReport'
import BrandTrendsReport from './components/BrandTrendsReport'
import PromotionsReport from './components/PromotionsReport'
import PromoInteractionReport from './components/PromoInteractionReport'

export default function App() {
  return (
    <ThemeProvider>
      <PasswordGate>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Navigate to="/import" replace />} />
              <Route path="/import" element={<ImportPage />} />
              <Route path="/brand-yoy" element={<BrandReport />} />
              <Route path="/brand-trends" element={<BrandTrendsReport />} />
              <Route path="/market-share" element={<MarketShareReport />} />
              <Route path="/promotions" element={<PromotionsReport />} />
              <Route path="/promo-interaction" element={<PromoInteractionReport />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </PasswordGate>
    </ThemeProvider>
  )
}
