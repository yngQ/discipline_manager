import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { Task } from '../types'
import { useAppStore } from '../store/useAppStore'
import { playCheck, playUncheck, vibrate } from '../lib/sound'

interface TaskCheckItemProps {
  task: Task
  done: boolean
}

const SPARKS = Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * Math.PI * 2
  return { x: Math.cos(angle) * 26, y: Math.sin(angle) * 26 }
})

export default function TaskCheckItem({ task, done }: TaskCheckItemProps) {
  const toggleTaskDone = useAppStore((s) => s.toggleTaskDone)
  const soundEnabled = useAppStore((s) => s.settings.soundEnabled)
  const vibrationEnabled = useAppStore((s) => s.settings.vibrationEnabled)
  const effectsEnabled = useAppStore((s) => s.settings.effectsEnabled)
  const [sparkKey, setSparkKey] = useState(0)
  const reduceMotion = useReducedMotion()

  const handleToggle = () => {
    toggleTaskDone(task.id)
    if (!done) {
      if (soundEnabled) playCheck()
      if (vibrationEnabled) vibrate(20)
      if (effectsEnabled && !reduceMotion) setSparkKey(Date.now())
    } else if (soundEnabled) {
      playUncheck()
    }
  }

  return (
    <motion.button
      role="checkbox"
      aria-checked={done}
      aria-label={`${task.title}: ${done ? 'выполнено' : 'не выполнено'}`}
      layout
      onClick={handleToggle}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 500, damping: 34 }}
      className={`flex w-full items-center gap-3.5 rounded-2xl border p-3.5 text-left transition-colors ${
        done
          ? 'border-line/40 bg-surface/50'
          : 'border-line bg-surface hover:bg-surface-2'
      }`}
    >
      <span
        aria-hidden="true"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl"
        style={{ background: `${task.color}26` }}
      >
        <motion.span animate={{ scale: done ? 0.85 : 1, opacity: done ? 0.55 : 1 }}>
          {task.emoji}
        </motion.span>
      </span>

      <span className="relative min-w-0 flex-1">
        <span
          className={`block truncate font-semibold transition-colors ${
            done ? 'text-muted' : 'text-ink'
          }`}
        >
          {task.title}
        </span>
        <motion.span
          initial={false}
          animate={{ scaleX: done ? 1 : 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="absolute top-1/2 left-0 h-[2px] w-full origin-left rounded bg-muted/70"
        />
      </span>

      <span className="relative shrink-0">
        <motion.span
          initial={false}
          animate={{
            backgroundColor: done ? 'var(--c-accent)' : 'rgba(0,0,0,0)',
            borderColor: done ? 'var(--c-accent)' : 'var(--c-line)',
            scale: done ? [1, 1.25, 1] : 1,
          }}
          transition={{ duration: 0.3 }}
          className="flex h-8 w-8 items-center justify-center rounded-full border-2"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <motion.path
              d="M4 12.5 9.5 18 20 6.5"
              stroke="var(--c-bg)"
              strokeWidth={3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={false}
              animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
            />
          </svg>
        </motion.span>

        <AnimatePresence>
          {sparkKey > 0 && done && (
            <motion.span
              key={sparkKey}
              className="pointer-events-none absolute inset-0"
              exit={{ opacity: 0 }}
            >
              {SPARKS.map((s, i) => (
                <motion.span
                  key={i}
                  initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                  animate={{ x: s.x, y: s.y, opacity: 0, scale: 0.3 }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                  className="absolute top-1/2 left-1/2 h-1.5 w-1.5 -translate-1/2 rounded-full"
                  style={{ background: 'var(--c-accent-2)' }}
                />
              ))}
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </motion.button>
  )
}
