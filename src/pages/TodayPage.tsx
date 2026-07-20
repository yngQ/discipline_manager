import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { format, parseISO } from 'date-fns'
import { ru } from 'date-fns/locale'
import { useAppStore, todayKeyOf } from '../store/useAppStore'
import { scheduledTasks } from '../engine/resolve'
import TaskCheckItem from '../components/TaskCheckItem'
import ConfettiBurst from '../components/ConfettiBurst'
import { playReward } from '../lib/sound'
import { PlusIcon } from '../components/icons'

export default function TodayPage() {
  const tasks = useAppStore((s) => s.tasks)
  const log = useAppStore((s) => s.log)
  const settings = useAppStore((s) => s.settings)

  const todayKey = todayKeyOf(settings)
  const todayTasks = scheduledTasks(tasks, todayKey)
  const dayLog = log[todayKey] ?? {}
  const doneCount = todayTasks.filter((t) => dayLog[t.id]).length
  const allDone = todayTasks.length > 0 && doneCount === todayTasks.length
  const progress = todayTasks.length > 0 ? doneCount / todayTasks.length : 0

  // праздничный залп при закрытии всех задач дня
  const [celebrateKey, setCelebrateKey] = useState(0)
  const wasAllDone = useRef(allDone)
  useEffect(() => {
    if (allDone && !wasAllDone.current) {
      setCelebrateKey(Date.now())
      if (settings.soundEnabled) playReward()
    }
    wasAllDone.current = allDone
  }, [allDone, settings.soundEnabled])

  const dateTitle = format(parseISO(todayKey), 'EEEE, d MMMM', { locale: ru })

  return (
    <div>
      <div className="mb-5">
        <h1 className="font-display text-2xl capitalize">{dateTitle}</h1>
        {todayTasks.length > 0 && (
          <div className="mt-3 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
              <motion.div
                className="h-full rounded-full"
                style={{
                  background:
                    'linear-gradient(90deg, var(--c-accent), var(--c-accent-2))',
                }}
                initial={false}
                animate={{ width: `${progress * 100}%` }}
                transition={{ type: 'spring', stiffness: 120, damping: 20 }}
              />
            </div>
            <span className="text-sm font-bold text-muted tabular-nums">
              {doneCount} из {todayTasks.length}
            </span>
          </div>
        )}
      </div>

      <AnimatePresence>
        {allDone && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, height: 0 }}
            animate={{ opacity: 1, scale: 1, height: 'auto' }}
            exit={{ opacity: 0, scale: 0.9, height: 0 }}
            className="relative mb-4 overflow-visible"
          >
            <div
              role="status"
              aria-live="polite"
              className="rounded-2xl border border-accent/40 bg-accent/10 p-4 text-center"
            >
              <div aria-hidden="true" className="text-3xl">🔥</div>
              <div className="font-display mt-1 text-lg">День закрыт!</div>
              <p className="mt-0.5 text-sm text-muted">
                Все задачи выполнены. Решимость растёт.
              </p>
              {settings.effectsEnabled && celebrateKey > 0 && (
                <ConfettiBurst key={celebrateKey} count={32} />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {todayTasks.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-dashed border-line bg-surface/40 p-8 text-center"
        >
          <div className="text-4xl">🌱</div>
          <h2 className="font-display mt-3 text-lg">На сегодня задач нет</h2>
          <p className="mx-auto mt-1 max-w-xs text-sm text-muted">
            Создайте рутинные задачи — ежедневные или по дням недели — и начните
            наполнять шкалу решимости.
          </p>
          <Link
            to="/routine"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-bg transition-transform hover:brightness-110 active:scale-95"
          >
            <PlusIcon width={16} height={16} />
            Создать рутину
          </Link>
        </motion.div>
      ) : (
        <motion.ul
          initial="hidden"
          animate="show"
          variants={{ show: { transition: { staggerChildren: 0.05 } } }}
          className="flex flex-col gap-2.5"
        >
          {todayTasks.map((task) => (
            <motion.li
              key={task.id}
              variants={{
                hidden: { opacity: 0, y: 14 },
                show: { opacity: 1, y: 0 },
              }}
            >
              <TaskCheckItem task={task} done={!!dayLog[task.id]} />
            </motion.li>
          ))}
        </motion.ul>
      )}
    </div>
  )
}
