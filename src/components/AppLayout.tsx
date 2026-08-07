import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { useAppStore } from '../store/useAppStore'
import ResolveBar from './ResolveBar'
import NavBar from './NavBar'

export default function AppLayout() {
  const theme = useAppStore((s) => s.settings.theme)
  const runRollover = useAppStore((s) => s.runRollover)
  const location = useLocation()
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  // закрытие прошедших дней: при старте, каждые 30 секунд и при возврате на вкладку
  useEffect(() => {
    runRollover()
    const interval = setInterval(runRollover, 30_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') runRollover()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [runRollover])

  return (
    <div className="min-h-dvh pb-[calc(9rem+env(safe-area-inset-bottom))]">
      <a
        href="#main-content"
        className="sr-only fixed top-2 left-2 z-[60] rounded-lg bg-accent px-3 py-2 font-bold text-bg focus:not-sr-only"
      >
        Перейти к содержимому
      </a>
      <ResolveBar />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-2xl scroll-pb-[calc(9rem+env(safe-area-inset-bottom))] px-4 pt-6"
      >
        <motion.div
          key={location.pathname}
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.25, ease: 'easeOut' }}
        >
          <Outlet />
        </motion.div>
      </main>
      <NavBar />
    </div>
  )
}
