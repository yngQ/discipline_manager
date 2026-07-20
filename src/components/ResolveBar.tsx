import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useSpring,
  useTransform,
  useReducedMotion,
} from 'motion/react'
import { useAppStore, useLiveResolve } from '../store/useAppStore'
import { ChevronDownIcon, FlameIcon } from './icons'

interface FlameConf {
  left: number
  delay: number
  duration: number
  scale: number
}

export default function ResolveBar() {
  const value = useLiveResolve()
  const collapsed = useAppStore((s) => s.barCollapsed)
  const toggleCollapsed = useAppStore((s) => s.toggleBarCollapsed)
  const effectsEnabled = useAppStore((s) => s.settings.effectsEnabled)
  const reduceMotion = useReducedMotion()

  const spring = useSpring(value, { stiffness: 55, damping: 15 })
  useEffect(() => {
    spring.set(value)
  }, [value, spring])

  const width = useTransform(spring, (v) => `${v}%`)
  const [display, setDisplay] = useState(value)
  useMotionValueEvent(spring, 'change', (v) => setDisplay(Math.round(v)))

  // всплеск «+N» при росте и дрожь при падении
  const prev = useRef(value)
  const [pulse, setPulse] = useState<{ delta: number; key: number } | null>(null)
  useEffect(() => {
    const delta = value - prev.current
    prev.current = value
    if (delta !== 0) setPulse({ delta, key: Date.now() })
  }, [value])

  const glowing = value >= 70
  const flaming = value >= 90 && effectsEnabled && !reduceMotion
  const dim = value < 30

  const flames = useMemo<FlameConf[]>(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        left: 4 + i * 8 + Math.random() * 5,
        delay: Math.random() * 1.1,
        duration: 0.9 + Math.random() * 0.6,
        scale: 0.7 + Math.random() * 0.8,
      })),
    [],
  )

  const fill = (height: string, rounded: string) => (
    <motion.div
      className={`relative h-full overflow-visible ${rounded}`}
      style={{ width }}
    >
      <div
        className={`h-full w-full ${rounded} ${glowing ? 'bar-glow' : ''} ${
          dim ? 'opacity-70 saturate-50' : ''
        }`}
        style={{
          background: 'linear-gradient(90deg, var(--c-accent), var(--c-accent-2))',
          height,
        }}
      >
        {effectsEnabled && !reduceMotion && !dim && (
          <div className="absolute inset-0 overflow-hidden rounded-full">
            <div className="bar-shimmer" />
          </div>
        )}
      </div>
      {flaming && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-full">
          {flames.map((f, i) => (
            <span
              key={i}
              className="flame-particle"
              style={{
                left: `${f.left}%`,
                animationDelay: `${f.delay}s`,
                animationDuration: `${f.duration}s`,
                transform: `scale(${f.scale})`,
              }}
            />
          ))}
        </div>
      )}
    </motion.div>
  )

  return (
    <motion.header
      layout
      className="sticky top-0 z-40 border-b border-line/60 bg-bg/75 backdrop-blur-xl"
    >
      <AnimatePresence initial={false} mode="wait">
        {collapsed ? (
          <motion.div
            key="mini"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="relative"
          >
            <div
              role="progressbar"
              aria-label="Шкала решимости"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={value}
              className="h-2 w-full bg-surface-2"
            >
              {fill('100%', '')}
            </div>
            <button
              onClick={toggleCollapsed}
              aria-label="Развернуть шкалу решимости"
              className="absolute right-3 top-2 flex items-center gap-1.5 rounded-b-xl border border-t-0 border-line bg-surface px-2.5 py-1 text-xs font-semibold text-muted transition-colors hover:text-ink"
            >
              <FlameIcon width={13} height={13} className="text-accent" />
              {display}%
              <ChevronDownIcon width={13} height={13} />
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="full"
            initial={{ opacity: 0, y: -18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -18 }}
            transition={{ duration: 0.18 }}
            className="mx-auto max-w-2xl px-4 py-3"
          >
            <div className="mb-2 flex items-end justify-between">
              <div className="flex items-center gap-2">
                <motion.span
                  animate={
                    flaming
                      ? { scale: [1, 1.18, 1], rotate: [0, -6, 6, 0] }
                      : { scale: 1 }
                  }
                  transition={
                    flaming ? { repeat: Infinity, duration: 1.6 } : undefined
                  }
                  className={glowing ? 'text-accent' : 'text-muted'}
                >
                  <FlameIcon width={20} height={20} />
                </motion.span>
                <span className="font-display text-sm tracking-widest text-muted uppercase">
                  Решимость
                </span>
              </div>
              <div className="relative flex items-center gap-2">
                <AnimatePresence>
                  {pulse && (
                    <motion.span
                      key={pulse.key}
                      initial={{ opacity: 0, y: 8, scale: 0.7 }}
                      animate={{ opacity: 1, y: -6, scale: 1 }}
                      exit={{ opacity: 0, y: -18 }}
                      transition={{ duration: 0.7 }}
                      onAnimationComplete={() => setPulse(null)}
                      className={`absolute -left-12 text-sm font-extrabold ${
                        pulse.delta > 0 ? 'text-accent-2' : 'text-red-400'
                      }`}
                    >
                      {pulse.delta > 0 ? `+${pulse.delta}` : pulse.delta}
                    </motion.span>
                  )}
                </AnimatePresence>
                <span className="font-display text-2xl leading-none text-ink tabular-nums">
                  {display}
                  <span className="text-base text-muted">%</span>
                </span>
                <button
                  onClick={toggleCollapsed}
                  aria-label="Свернуть шкалу решимости"
                  className="rounded-lg p-1 text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  <ChevronDownIcon width={18} height={18} className="rotate-180" />
                </button>
              </div>
            </div>
            <motion.div
              role="progressbar"
              aria-label="Шкала решимости"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={value}
              key={pulse && pulse.delta < 0 ? pulse.key : 'steady'}
              animate={
                !reduceMotion && pulse && pulse.delta < 0
                  ? { x: [0, -7, 7, -4, 4, 0] }
                  : { x: 0 }
              }
              transition={{ duration: 0.45 }}
              className="h-3.5 w-full rounded-full border border-line bg-surface-2"
            >
              {fill('100%', 'rounded-full')}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  )
}
