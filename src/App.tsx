import { lazy, Suspense } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import AppLayout from './components/AppLayout'

const TodayPage = lazy(() => import('./pages/TodayPage'))
const RoutinePage = lazy(() => import('./pages/RoutinePage'))
const RewardsPage = lazy(() => import('./pages/RewardsPage'))
const HistoryPage = lazy(() => import('./pages/HistoryPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))

export default function App() {
  return (
    <HashRouter>
      <Suspense
        fallback={
          <div className="flex min-h-dvh items-center justify-center text-sm text-muted">
            Загрузка…
          </div>
        }
      >
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<TodayPage />} />
            <Route path="routine" element={<RoutinePage />} />
            <Route path="rewards" element={<RewardsPage />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Routes>
      </Suspense>
    </HashRouter>
  )
}
