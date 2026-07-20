import { NavLink } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  ChartIcon,
  ChecklistIcon,
  GearIcon,
  RepeatIcon,
  TrophyIcon,
} from './icons'

const ITEMS = [
  { to: '/', label: 'Сегодня', icon: ChecklistIcon },
  { to: '/routine', label: 'Рутина', icon: RepeatIcon },
  { to: '/rewards', label: 'Награды', icon: TrophyIcon },
  { to: '/history', label: 'История', icon: ChartIcon },
  { to: '/settings', label: 'Настройки', icon: GearIcon },
]

export default function NavBar() {
  return (
    <nav
      aria-label="Основная навигация"
      className="fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto mb-3 flex w-fit items-center gap-1 rounded-2xl border border-line bg-surface/90 p-1.5 shadow-2xl shadow-black/50 backdrop-blur-xl">
        {ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'}>
            {({ isActive }) => (
              <motion.span
                whileTap={{ scale: 0.88 }}
                className={`relative flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[10px] font-semibold transition-colors sm:px-4 ${
                  isActive ? 'text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="nav-pill"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    className="absolute inset-0 rounded-xl border border-accent/30 bg-accent/15"
                  />
                )}
                <Icon
                  width={20}
                  height={20}
                  className={isActive ? 'text-accent' : undefined}
                />
                <span className="relative">{label}</span>
              </motion.span>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
