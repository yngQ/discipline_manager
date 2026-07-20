import { useMemo } from 'react'
import { motion } from 'motion/react'
import { addDays, format, parseISO, startOfISOWeek, subWeeks } from 'date-fns'
import { ru } from 'date-fns/locale'
import { useAppStore, useLiveResolve, todayKeyOf } from '../store/useAppStore'
import { completionRatio, perfectDayStreak } from '../engine/resolve'

const WEEKS = 12

function StatCard({ icon, value, label }: { icon: string; value: string; label: string }) {
  return (
    <div className="flex-1 rounded-2xl border border-line bg-surface p-3.5 text-center">
      <div className="text-xl">{icon}</div>
      <div className="font-display mt-1 text-xl">{value}</div>
      <div className="mt-0.5 text-[11px] font-semibold text-muted">{label}</div>
    </div>
  )
}

function Heatmap() {
  const tasks = useAppStore((s) => s.tasks)
  const log = useAppStore((s) => s.log)
  const settings = useAppStore((s) => s.settings)
  const todayKey = todayKeyOf(settings)

  const weeks = useMemo(() => {
    const start = startOfISOWeek(subWeeks(parseISO(todayKey), WEEKS - 1))
    return Array.from({ length: WEEKS }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => {
        const key = format(addDays(start, w * 7 + d), 'yyyy-MM-dd')
        return {
          key,
          future: key > todayKey,
          isToday: key === todayKey,
          ratio: completionRatio(tasks, log, key),
        }
      }),
    )
  }, [tasks, log, todayKey])

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <h2 className="mb-3 text-sm font-bold tracking-wide text-muted uppercase">
        Выполнение задач · {WEEKS} недель
      </h2>
      <div className="flex justify-between gap-1">
        {weeks.map((week, wi) => (
          <div key={wi} className="flex flex-1 flex-col gap-1">
            {week.map((day) => (
              <motion.div
                key={day.key}
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: wi * 0.025 }}
                title={`${format(parseISO(day.key), 'd MMMM', { locale: ru })}${
                  day.ratio !== null ? ` — ${Math.round(day.ratio * 100)}%` : ''
                }`}
                className={`aspect-square w-full rounded-[4px] ${
                  day.isToday ? 'ring-1 ring-accent-2' : ''
                }`}
                style={{
                  background: day.future
                    ? 'transparent'
                    : day.ratio === null
                      ? 'var(--c-surface-2)'
                      : `color-mix(in srgb, var(--c-accent) ${Math.round(
                          15 + day.ratio * 85,
                        )}%, var(--c-surface-2))`,
                }}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-[10px] text-muted">
        Меньше
        {[0, 0.33, 0.66, 1].map((r) => (
          <span
            key={r}
            className="h-2.5 w-2.5 rounded-[3px]"
            style={{
              background: `color-mix(in srgb, var(--c-accent) ${Math.round(
                15 + r * 85,
              )}%, var(--c-surface-2))`,
            }}
          />
        ))}
        Больше
      </div>
    </div>
  )
}

function ResolveChart() {
  const resolve = useAppStore((s) => s.resolve)
  const settings = useAppStore((s) => s.settings)
  const live = useLiveResolve()
  const todayKey = todayKeyOf(settings)

  const points = useMemo(() => {
    const days = 30
    const result: { key: string; value: number | null }[] = []
    for (let i = days - 1; i >= 0; i--) {
      const key = format(addDays(parseISO(todayKey), -i), 'yyyy-MM-dd')
      const value = key === todayKey ? live : resolve.history[key]
      result.push({ key, value: value ?? null })
    }
    return result
  }, [resolve.history, live, todayKey])

  const W = 600
  const H = 160
  const PAD = 8

  const availablePoints = points.filter(
    (point): point is { key: string; value: number } => point.value !== null,
  )

  if (availablePoints.length < 2) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-4">
        <h2 className="mb-1 text-sm font-bold tracking-wide text-muted uppercase">
          Шкала решимости · 30 дней
        </h2>
        <p className="py-6 text-center text-sm text-muted">
          График появится через пару дней — продолжайте выполнять рутину.
        </p>
      </div>
    )
  }

  const x = (i: number) => PAD + (i / (points.length - 1)) * (W - PAD * 2)
  const y = (v: number) => H - PAD - (v / 100) * (H - PAD * 2)
  const segments: { index: number; value: number }[][] = []
  for (const [index, point] of points.entries()) {
    if (point.value === null) continue
    const previous = segments.at(-1)
    if (!previous || previous.at(-1)!.index !== index - 1) {
      segments.push([])
    }
    segments.at(-1)!.push({ index, value: point.value })
  }
  const drawableSegments = segments.filter((segment) => segment.length >= 2)
  const lastPoint = availablePoints.at(-1)!
  const lastIndex = points.findIndex((point) => point.key === lastPoint.key)

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <h2 className="mb-3 text-sm font-bold tracking-wide text-muted uppercase">
        Шкала решимости · 30 дней
      </h2>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        <defs>
          <linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--c-accent)" stopOpacity="0.35" />
            <stop offset="100%" stopColor="var(--c-accent)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="chart-stroke" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--c-accent)" />
            <stop offset="100%" stopColor="var(--c-accent-2)" />
          </linearGradient>
        </defs>
        {[25, 50, 75].map((v) => (
          <line
            key={v}
            x1={PAD}
            x2={W - PAD}
            y1={y(v)}
            y2={y(v)}
            stroke="var(--c-line)"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
        ))}
        {drawableSegments.map((segment, segmentIndex) => {
          const linePath = segment
            .map(
              (point, pointIndex) =>
                `${pointIndex === 0 ? 'M' : 'L'}${x(point.index).toFixed(1)},${y(
                  point.value,
                ).toFixed(1)}`,
            )
            .join(' ')
          const first = segment[0]
          const last = segment[segment.length - 1]
          const areaPath = `${linePath} L${x(last.index).toFixed(1)},${H - PAD} L${x(
            first.index,
          ).toFixed(1)},${H - PAD} Z`
          return (
            <g key={segmentIndex}>
              <motion.path
                d={areaPath}
                fill="url(#chart-fill)"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.8, delay: 0.25 }}
              />
              <motion.path
                d={linePath}
                fill="none"
                stroke="url(#chart-stroke)"
                strokeWidth="3"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1, ease: 'easeOut' }}
              />
            </g>
          )
        })}
        <motion.circle
          cx={x(lastIndex)}
          cy={y(lastPoint.value)}
          r="5"
          fill="var(--c-accent-2)"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.9, type: 'spring', stiffness: 400 }}
        />
      </svg>
      <div className="mt-1 flex justify-between text-[10px] text-muted">
        <span>{format(parseISO(points[0].key), 'd MMM', { locale: ru })}</span>
        <span>Сегодня</span>
      </div>
    </div>
  )
}

export default function HistoryPage() {
  const tasks = useAppStore((s) => s.tasks)
  const log = useAppStore((s) => s.log)
  const settings = useAppStore((s) => s.settings)
  const live = useLiveResolve()
  const todayKey = todayKeyOf(settings)

  const streak = perfectDayStreak(tasks, log, todayKey)
  const totalDone = useMemo(
    () =>
      Object.values(log).reduce(
        (sum, day) => sum + Object.values(day).filter(Boolean).length,
        0,
      ),
    [log],
  )

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl">История</h1>

      <div className="flex gap-2.5">
        <StatCard icon="🔥" value={String(streak)} label="дней без пропусков" />
        <StatCard icon="⚡" value={`${live}%`} label="решимость сейчас" />
        <StatCard icon="✅" value={String(totalDone)} label="задач выполнено" />
      </div>

      <ResolveChart />
      <Heatmap />
    </div>
  )
}
