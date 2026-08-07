import { useId, useMemo, useState, type KeyboardEvent } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { addDays, format, parseISO, startOfISOWeek, subWeeks } from 'date-fns'
import { ru } from 'date-fns/locale'
import { useAppStore, useLiveResolve, todayKeyOf } from '../store/useAppStore'
import { completionRatio, perfectDayStreak } from '../engine/resolve'
import {
  heatmapNeighbor,
  heatmapTableRows,
  resolveInspectKey,
  resolveSelectedKey,
  type HeatmapDayCell,
} from './historyHeatmap'

const WEEKS = 12

function formatDayLong(key: string) {
  return format(parseISO(key), 'd MMMM yyyy', { locale: ru })
}

function formatDayShort(key: string) {
  return format(parseISO(key), 'd MMMM', { locale: ru })
}

function formatPct(ratio: number) {
  return `${Math.round(ratio * 100)}%`
}

function dayValueLabel(ratio: number | null) {
  return ratio === null ? 'Нет задач' : formatPct(ratio)
}

function DayDetail({ id, label }: { id?: string; label: string }) {
  return (
    <p
      id={id}
      className="mt-2 min-h-5 text-center text-xs font-semibold text-ink"
      aria-live="polite"
    >
      {label}
    </p>
  )
}

function StatCard({ icon, value, label }: { icon: string; value: string; label: string }) {
  return (
    <div className="flex-1 rounded-2xl border border-line bg-surface p-3.5 text-center">
      <div className="text-xl">{icon}</div>
      <div className="font-display mt-1 text-xl">{value}</div>
      <div className="mt-0.5 text-[11px] font-semibold text-muted">{label}</div>
    </div>
  )
}

function cellRing(opts: {
  isToday: boolean
  isActive: boolean
  isKeyboardFocus: boolean
}) {
  if (opts.isKeyboardFocus) return 'ring-2 ring-accent-2'
  if (opts.isActive || opts.isToday) return 'ring-1 ring-accent-2'
  return ''
}

function Heatmap() {
  const tasks = useAppStore((s) => s.tasks)
  const log = useAppStore((s) => s.log)
  const settings = useAppStore((s) => s.settings)
  const todayKey = todayKeyOf(settings)
  const reduceMotion = useReducedMotion()
  const uid = useId()
  const detailId = `${uid}-detail`
  const dayDomId = (key: string) => `${uid}-day-${key}`
  const [hoverKey, setHoverKey] = useState<string | null>(null)
  const [pinnedKey, setPinnedKey] = useState<string | null>(null)
  const [focusKey, setFocusKey] = useState<string | null>(null)
  const [gridFocused, setGridFocused] = useState(false)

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
        } satisfies HeatmapDayCell
      }),
    )
  }, [tasks, log, todayKey])

  const byKey = useMemo(() => {
    const map = new Map<string, HeatmapDayCell>()
    for (const day of weeks.flat()) map.set(day.key, day)
    return map
  }, [weeks])

  const tableRows = useMemo(() => heatmapTableRows(weeks), [weeks])

  const keyboardDay = byKey.get(focusKey ?? pinnedKey ?? todayKey)
  const keyboardKey =
    keyboardDay && !keyboardDay.future ? keyboardDay.key : todayKey

  const activeKey = resolveInspectKey({
    hoverKey,
    focusKey: keyboardKey,
    pinnedKey,
    containerFocused: gridFocused,
    fallbackKey: todayKey,
  })
  const activeDay = byKey.get(activeKey)
  const todayDay = byKey.get(todayKey)
  const detailLabel =
    activeDay && !activeDay.future
      ? `${formatDayShort(activeDay.key)} — ${dayValueLabel(activeDay.ratio)}`
      : todayDay
        ? `${formatDayShort(todayDay.key)} — ${dayValueLabel(todayDay.ratio)}`
        : formatDayShort(todayKey)

  const selectedKey = resolveSelectedKey({
    pinnedKey,
    activeKey: keyboardKey,
    containerFocused: gridFocused,
  })

  const togglePin = (key: string) => {
    setPinnedKey((prev) => (prev === key ? null : key))
  }

  const focusDay = (key: string) => {
    setFocusKey(key)
    setHoverKey(key)
  }

  const moveFocus = (fromKey: string, dWeek: number, dDay: number) => {
    const next = heatmapNeighbor(weeks, fromKey, dWeek, dDay)
    if (!next) return
    focusDay(next.key)
  }

  const onGridKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      moveFocus(keyboardKey, -1, 0)
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      moveFocus(keyboardKey, 1, 0)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      moveFocus(keyboardKey, 0, -1)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      moveFocus(keyboardKey, 0, 1)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      togglePin(keyboardKey)
    } else if (e.key === 'Escape') {
      setPinnedKey(null)
      setHoverKey(null)
      setFocusKey(null)
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <h2 className="mb-3 text-sm font-bold tracking-wide text-muted uppercase">
        Выполнение задач · {WEEKS} недель
      </h2>
      <div
        role="listbox"
        aria-multiselectable="false"
        tabIndex={0}
        aria-label={`Теплокарта выполнения задач за ${WEEKS} недель`}
        aria-describedby={detailId}
        aria-activedescendant={gridFocused ? dayDomId(keyboardKey) : undefined}
        className="flex justify-between gap-1 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent-2/60 focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        onKeyDown={onGridKeyDown}
        onFocus={() => setGridFocused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setGridFocused(false)
            setHoverKey(null)
          }
        }}
        onMouseLeave={() => setHoverKey(null)}
      >
        {weeks.map((week, wi) => (
          <div
            key={week[0].key}
            role="presentation"
            className="flex flex-1 flex-col gap-1"
          >
            {week.map((day) => {
              const interactive = !day.future
              const isPinned = pinnedKey === day.key
              const isHovered = hoverKey === day.key
              const isActive = isPinned || isHovered || activeKey === day.key
              const isKeyboardFocus =
                gridFocused && interactive && day.key === keyboardKey
              return (
                <motion.div
                  key={day.key}
                  id={interactive ? dayDomId(day.key) : undefined}
                  role={interactive ? 'option' : undefined}
                  aria-selected={
                    interactive ? selectedKey === day.key : undefined
                  }
                  aria-label={
                    interactive
                      ? `${formatDayShort(day.key)} — ${dayValueLabel(day.ratio)}`
                      : undefined
                  }
                  initial={reduceMotion ? false : { opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: wi * 0.025 }}
                  onMouseEnter={() => {
                    if (!interactive) return
                    focusDay(day.key)
                  }}
                  onClick={() => {
                    if (!interactive) return
                    focusDay(day.key)
                    togglePin(day.key)
                  }}
                  className={`aspect-square w-full rounded-[4px] transition-[filter] ${
                    interactive ? 'cursor-pointer hover:brightness-125' : ''
                  } ${cellRing({
                    isToday: day.isToday,
                    isActive: isActive && interactive,
                    isKeyboardFocus,
                  })}`}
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
              )
            })}
          </div>
        ))}
      </div>
      <DayDetail id={detailId} label={detailLabel} />
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[10px] text-muted">
        Меньше
        {[0, 0.33, 0.66, 1].map((r) => (
          <span
            key={r}
            className="size-2.5 rounded-[3px]"
            style={{
              background: `color-mix(in srgb, var(--c-accent) ${Math.round(
                15 + r * 85,
              )}%, var(--c-surface-2))`,
            }}
          />
        ))}
        Больше
      </div>
      <details className="mt-3 text-xs text-muted">
        <summary className="cursor-pointer font-semibold text-ink">
          Данные таблицей
        </summary>
        <div className="mt-2 max-h-52 overflow-auto rounded-lg border border-line">
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-surface-2">
              <tr>
                <th scope="col" className="px-2 py-1.5">Дата</th>
                <th scope="col" className="px-2 py-1.5">Выполнение</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((day) => (
                <tr
                  key={day.key}
                  className={`border-t border-line/60 ${
                    pinnedKey === day.key ? 'bg-surface-2 text-ink' : ''
                  }`}
                >
                  <td className="px-2 py-1.5">{formatDayLong(day.key)}</td>
                  <td className="px-2 py-1.5">{dayValueLabel(day.ratio)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

function ResolveChart() {
  const resolve = useAppStore((s) => s.resolve)
  const settings = useAppStore((s) => s.settings)
  const live = useLiveResolve()
  const todayKey = todayKeyOf(settings)
  const reduceMotion = useReducedMotion()
  const uid = useId()
  const detailId = `${uid}-detail`
  const pointDomId = (key: string) => `${uid}-point-${key}`
  const [hoverKey, setHoverKey] = useState<string | null>(null)
  const [pinnedKey, setPinnedKey] = useState<string | null>(null)
  const [focusIndex, setFocusIndex] = useState(-1)
  const [chartFocused, setChartFocused] = useState(false)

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

  const availablePoints = useMemo(
    () =>
      points.filter(
        (point): point is { key: string; value: number } => point.value !== null,
      ),
    [points],
  )
  const pointIndexByKey = useMemo(() => {
    const map = new Map<string, number>()
    for (const [index, point] of points.entries()) map.set(point.key, index)
    return map
  }, [points])
  const tableRows = useMemo(() => [...availablePoints].reverse(), [availablePoints])
  const safeFocusIndex =
    availablePoints.length === 0
      ? 0
      : focusIndex < 0 || focusIndex >= availablePoints.length
        ? availablePoints.length - 1
        : focusIndex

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
  const lastIndex = pointIndexByKey.get(lastPoint.key) ?? points.length - 1
  const values = availablePoints.map((point) => point.value)
  const chartLabel = `Шкала решимости за 30 дней: минимум ${Math.min(
    ...values,
  )}%, максимум ${Math.max(...values)}%, последнее значение ${lastPoint.value}%`

  const keyboardPoint = availablePoints[safeFocusIndex] ?? lastPoint
  const activeKey = resolveInspectKey({
    hoverKey,
    focusKey: keyboardPoint.key,
    pinnedKey,
    containerFocused: chartFocused,
    fallbackKey: lastPoint.key,
  })
  const activePoint =
    availablePoints.find((point) => point.key === activeKey) ?? lastPoint
  const activePointIndex = pointIndexByKey.get(activePoint.key) ?? lastIndex
  const detailLabel = `${formatDayShort(activePoint.key)} — ${activePoint.value}%`
  const showEndpoint = activePoint.key !== lastPoint.key
  const selectedKey = resolveSelectedKey({
    pinnedKey,
    activeKey: keyboardPoint.key,
    containerFocused: chartFocused,
  })

  const togglePin = (key: string) => {
    setPinnedKey((prev) => (prev === key ? null : key))
  }

  const focusPoint = (avIndex: number) => {
    const point = availablePoints[avIndex]
    if (!point) return
    setFocusIndex(avIndex)
    setHoverKey(point.key)
  }

  const moveFocusFrom = (current: number, delta: number) => {
    const next = Math.max(0, Math.min(availablePoints.length - 1, current + delta))
    focusPoint(next)
  }

  const onChartKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      moveFocusFrom(safeFocusIndex, -1)
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      moveFocusFrom(safeFocusIndex, 1)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      togglePin(keyboardPoint.key)
    } else if (e.key === 'Escape') {
      setPinnedKey(null)
      setHoverKey(null)
      setFocusIndex(-1)
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <h2 className="mb-3 text-sm font-bold tracking-wide text-muted uppercase">
        Шкала решимости · 30 дней
      </h2>
      <div
        role="listbox"
        aria-orientation="horizontal"
        aria-multiselectable="false"
        tabIndex={0}
        aria-label={chartLabel}
        aria-describedby={detailId}
        aria-activedescendant={
          chartFocused ? pointDomId(keyboardPoint.key) : undefined
        }
        className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent-2/60 focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        onKeyDown={onChartKeyDown}
        onFocus={() => setChartFocused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setChartFocused(false)
            setHoverKey(null)
          }
        }}
        onMouseLeave={() => setHoverKey(null)}
      >
        <div className="sr-only" role="presentation">
          {availablePoints.map((point) => (
            <div
              key={point.key}
              id={pointDomId(point.key)}
              role="option"
              aria-selected={selectedKey === point.key}
              aria-label={`${formatDayShort(point.key)} — ${point.value}%`}
            />
          ))}
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" aria-hidden>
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
                  initial={reduceMotion ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.8, delay: 0.25 }}
                />
                <motion.path
                  d={linePath}
                  fill="none"
                  stroke="url(#chart-stroke)"
                  strokeWidth="3"
                  strokeLinecap="round"
                  initial={reduceMotion ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1, ease: 'easeOut' }}
                />
              </g>
            )
          })}
          {(hoverKey || pinnedKey || chartFocused) && activePointIndex >= 0 && (
            <line
              x1={x(activePointIndex)}
              x2={x(activePointIndex)}
              y1={PAD}
              y2={H - PAD}
              stroke="var(--c-line)"
              strokeWidth="1"
              strokeDasharray="3 4"
              opacity="0.9"
            />
          )}
          <motion.circle
            cx={x(lastIndex)}
            cy={y(lastPoint.value)}
            r="4"
            fill="var(--c-accent-2)"
            initial={reduceMotion ? false : { scale: 0 }}
            animate={{ scale: showEndpoint ? 1 : 0 }}
            transition={{ delay: 0.9, type: 'spring', stiffness: 400 }}
            style={{ pointerEvents: 'none' }}
          />
          <circle
            cx={x(activePointIndex)}
            cy={y(activePoint.value)}
            r="5"
            fill="var(--c-accent-2)"
            stroke="var(--c-surface)"
            strokeWidth="2"
            style={{ pointerEvents: 'none' }}
          />
          {availablePoints.map((point, avIndex) => {
            const index = pointIndexByKey.get(point.key) ?? 0
            return (
              <circle
                key={point.key}
                cx={x(index)}
                cy={y(point.value)}
                r="12"
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => focusPoint(avIndex)}
                onClick={() => {
                  focusPoint(avIndex)
                  togglePin(point.key)
                }}
              />
            )
          })}
        </svg>
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted">
        <span>{format(parseISO(points[0].key), 'd MMM', { locale: ru })}</span>
        <span>Сегодня</span>
      </div>
      <DayDetail id={detailId} label={detailLabel} />
      <details className="mt-3 text-xs text-muted">
        <summary className="cursor-pointer font-semibold text-ink">
          Данные графика таблицей
        </summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr>
              <th scope="col" className="py-1">Дата</th>
              <th scope="col" className="py-1">Решимость</th>
            </tr>
          </thead>
          <tbody>
            {tableRows.map((point) => (
              <tr
                key={point.key}
                className={`border-t border-line/60 ${
                  pinnedKey === point.key ? 'bg-surface-2 text-ink' : ''
                }`}
              >
                <td className="py-1">{formatDayLong(point.key)}</td>
                <td className="py-1">{point.value}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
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
        <StatCard icon="🔥" value={String(streak)} label="streak дней 100% выполнения" />
        <StatCard icon="⚡" value={`${live}%`} label="решимость сейчас" />
        <StatCard icon="✅" value={String(totalDone)} label="задач выполнено" />
      </div>

      <ResolveChart />
      <Heatmap />
    </div>
  )
}
