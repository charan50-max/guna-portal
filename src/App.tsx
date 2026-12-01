import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import { Layout } from './components/Layout'
import { PortalSessionProvider } from './context/PortalSessionContext'

const Home = lazy(() =>
  import('./pages/Home').then((m) => ({ default: m.Home }))
)
const PublicPortal = lazy(() =>
  import('./pages/PublicPortal').then((m) => ({ default: m.PublicPortal }))
)
const OfficialPortal = lazy(() =>
  import('./pages/OfficialPortal').then((m) => ({ default: m.OfficialPortal }))
)
const ContractorPortal = lazy(() =>
  import('./pages/ContractorPortal').then((m) => ({ default: m.ContractorPortal }))
)

function RouteFallback() {
  return <div className="route-fallback" role="status" aria-live="polite" />
}

export default function App() {
  return (
    <PortalSessionProvider>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route
            index
            element={
              <Suspense fallback={<RouteFallback />}>
                <Home />
              </Suspense>
            }
          />
          <Route
            path="public"
            element={
              <Suspense fallback={<RouteFallback />}>
                <PublicPortal />
              </Suspense>
            }
          />
          <Route
            path="official"
            element={
              <Suspense fallback={<RouteFallback />}>
                <OfficialPortal />
              </Suspense>
            }
          />
          <Route
            path="contractor"
            element={
              <Suspense fallback={<RouteFallback />}>
                <ContractorPortal />
              </Suspense>
            }
          />
        </Route>
      </Routes>
    </PortalSessionProvider>
  )
}
