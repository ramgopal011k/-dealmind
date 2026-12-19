import { useEffect } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import Shell from './components/Shell'
import { ToastProvider } from './components/primitives'
import { connect } from './services/api'
import Dashboard from './pages/Dashboard'
import Deals from './pages/Deals'
import DealDetail from './pages/DealDetail'
import Tasks from './pages/Tasks'
import Intelligence from './pages/Intelligence'
import Settings from './pages/Settings'
import NotFound from './pages/NotFound'

export default function App() {
  useEffect(() => {
    connect()
  }, [])

  return (
    <BrowserRouter>
      <ToastProvider>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Dashboard />} />
            <Route path="deals" element={<Deals />} />
            <Route path="deals/:id" element={<DealDetail />} />
            <Route path="tasks" element={<Tasks />} />
            <Route path="intelligence" element={<Intelligence />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </ToastProvider>
    </BrowserRouter>
  )
}
