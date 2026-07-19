import { HashRouter, Route, Routes } from 'react-router-dom'
import AppLayout from './components/AppLayout'
import TodayPage from './pages/TodayPage'
import RoutinePage from './pages/RoutinePage'
import RewardsPage from './pages/RewardsPage'
import HistoryPage from './pages/HistoryPage'
import SettingsPage from './pages/SettingsPage'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<TodayPage />} />
          <Route path="routine" element={<RoutinePage />} />
          <Route path="rewards" element={<RewardsPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
