import {
  addDays,
  differenceInCalendarDays,
  format,
  getISODay,
  isValid,
  parseISO,
  subHours,
} from 'date-fns'
import type {
  CompletionLog,
  ResolveMechanics,
  ResolveState,
  Task,
  Weekday,
} from '../types'

export const clampValue = (v: number) => Math.min(100, Math.max(0, Math.round(v)))
export const MAX_ROLLOVER_DAYS = 3_700

/**
 * Ключ «логического дня» с учётом настройки конца дня:
 * при dayEndHour = 3 время до 03:00 относится к предыдущему дню.
 */
export function getDayKey(now: Date, dayEndHour: number): string {
  return format(subHours(now, dayEndHour), 'yyyy-MM-dd')
}

/**
 * Час начала дня можно менять немедленно, только если это не переводит уже
 * начатый логический день на соседнюю календарную дату.
 */
export function canChangeDayEndHour(
  now: Date,
  currentHour: number,
  nextHour: number,
): boolean {
  return getDayKey(now, currentHour) === getDayKey(now, nextHour)
}

export function weekdayOf(dateKey: string): Weekday {
  return getISODay(parseISO(dateKey)) as Weekday
}

export function isScheduledOn(task: Task, dateKey: string): boolean {
  if (task.createdDay > dateKey) return false
  // День архивации остаётся последним активным днём задачи: выполненная до
  // архивации задача не должна исчезать из итогового расчёта этого дня.
  if (task.archivedDay && task.archivedDay < dateKey) return false
  if (task.schedule.type === 'daily') return true
  return task.schedule.days.includes(weekdayOf(dateKey))
}

export function scheduledTasks(tasks: Task[], dateKey: string): Task[] {
  return tasks
    .filter((t) => isScheduledOn(t, dateKey))
    .sort((a, b) => a.order - b.order)
}

/** Доля выполненных задач за день; null — если на день ничего не запланировано */
export function completionRatio(
  tasks: Task[],
  log: CompletionLog,
  dateKey: string,
): number | null {
  const scheduled = scheduledTasks(tasks, dateKey)
  if (scheduled.length === 0) return null
  const dayLog = log[dateKey] ?? {}
  const done = scheduled.filter((t) => dayLog[t.id]).length
  return done / scheduled.length
}

/**
 * Итог дня для шкалы решимости:
 * - 100% задач — полный прирост;
 * - больше половины — уменьшенный прирост;
 * - меньше половины — лёгкий штраф;
 * - ни одной — полный штраф;
 * - день без задач — без изменений.
 */
export function dayDelta(ratio: number | null, m: ResolveMechanics): number {
  if (ratio === null) return 0
  if (ratio >= 1) return m.fullDayGain
  if (ratio === 0) return -m.missPenalty
  if (ratio >= 0.5) return Math.round(m.fullDayGain * ratio * 0.5)
  return -Math.round(m.missPenalty * (1 - ratio) * 0.5)
}

/** Предварительный вклад текущего (ещё не закрытого) дня: штрафы не показываем заранее */
export function provisionalDelta(ratio: number | null, m: ResolveMechanics): number {
  return Math.max(0, dayDelta(ratio, m))
}

/** Текущее «живое» значение шкалы с учётом сегодняшнего прогресса */
export function liveResolveValue(
  resolve: ResolveState,
  tasks: Task[],
  log: CompletionLog,
  mechanics: ResolveMechanics,
  todayKey: string,
): number {
  const ratio = completionRatio(tasks, log, todayKey)
  return clampValue(resolve.baseValue + provisionalDelta(ratio, mechanics))
}

/**
 * Закрывает все прошедшие дни от lastProcessedDate до вчерашнего включительно.
 * Идемпотентно: повторный вызов с тем же todayKey ничего не меняет.
 */
export function processRollover(
  resolve: ResolveState,
  tasks: Task[],
  log: CompletionLog,
  mechanics: ResolveMechanics,
  todayKey: string,
): ResolveState {
  let base = resolve.baseValue
  let last = resolve.lastProcessedDate
  const history = { ...resolve.history }

  const today = parseISO(todayKey)
  const parsedLast = parseISO(last)
  if (!isValid(today)) return resolve

  // Защита от повреждённого localStorage: не даём некорректной или слишком
  // старой дате запустить бесконечный/очень долгий цикл. При повреждённой
  // или будущей дате начинаем со дня перед вчерашним, чтобы вчерашний день
  // всё равно получил итог и запись в истории.
  if (!isValid(parsedLast) || last >= todayKey) {
    last = format(addDays(today, -2), 'yyyy-MM-dd')
  } else if (differenceInCalendarDays(today, parsedLast) > MAX_ROLLOVER_DAYS) {
    last = format(addDays(today, -MAX_ROLLOVER_DAYS), 'yyyy-MM-dd')
  }

  let cursor = addDays(parseISO(last), 1)
  let key = format(cursor, 'yyyy-MM-dd')
  let processed = 0
  while (key < todayKey && processed < MAX_ROLLOVER_DAYS) {
    base = clampValue(base + dayDelta(completionRatio(tasks, log, key), mechanics))
    history[key] = base
    last = key
    cursor = addDays(cursor, 1)
    key = format(cursor, 'yyyy-MM-dd')
    processed += 1
  }

  if (last === resolve.lastProcessedDate) return resolve
  return { baseValue: base, history, lastProcessedDate: last }
}

/**
 * Сколько дней подряд (включая сегодня с «живым» значением)
 * шкала держится не ниже порога.
 */
export function thresholdStreak(
  resolve: ResolveState,
  liveValue: number,
  todayKey: string,
  threshold: number,
): number {
  if (liveValue < threshold) return 0
  let streak = 1
  let cursor = addDays(parseISO(todayKey), -1)
  for (;;) {
    const key = format(cursor, 'yyyy-MM-dd')
    const value = resolve.history[key]
    if (value === undefined || value < threshold) break
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

/**
 * Серия дней подряд (заканчивая сегодняшним или вчерашним днём),
 * когда все запланированные задачи были выполнены.
 * Дни без запланированных задач серию не прерывают.
 */
export function perfectDayStreak(
  tasks: Task[],
  log: CompletionLog,
  todayKey: string,
): number {
  const earliest = Object.keys(log).sort()[0]
  if (!earliest) return 0

  let streak = 0
  let cursor = parseISO(todayKey)
  let isToday = true
  // ограничение в 10 лет — защита от бесконечного цикла
  for (let i = 0; i < 3700; i++) {
    const key = format(cursor, 'yyyy-MM-dd')
    if (key < earliest) break
    const ratio = completionRatio(tasks, log, key)
    if (ratio === 1) {
      streak += 1
    } else if (ratio !== null && !isToday) {
      break
    }
    // сегодняшний незакрытый день и дни без задач серию не прерывают
    isToday = false
    cursor = addDays(cursor, -1)
  }
  return streak
}
