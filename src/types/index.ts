/** День недели в формате ISO: 1 = понедельник … 7 = воскресенье */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

export type TaskSchedule = { type: 'daily' } | { type: 'weekly'; days: Weekday[] }

export interface TaskActiveRange {
  from: string
  /** Последний активный день включительно; null — диапазон открыт */
  to: string | null
}

export interface Task {
  id: string
  title: string
  emoji: string
  color: string
  schedule: TaskSchedule
  order: number
  /** Ключ дня 'yyyy-MM-dd', с которого задача участвует в расписании */
  createdDay: string
  /** Ключ дня, с которого задача выведена из расписания (архив) */
  archivedDay: string | null
  /** История периодов активности, чтобы archive/restore не менял прошлые дни */
  activeRanges: TaskActiveRange[]
}

/** taskId -> выполнена ли задача */
export type DayLog = Record<string, boolean>
/** 'yyyy-MM-dd' -> отметки за день */
export type CompletionLog = Record<string, DayLog>

export interface ResolveState {
  /** Значение шкалы на конец последнего обработанного дня, 0–100 */
  baseValue: number
  /** 'yyyy-MM-dd' -> значение шкалы на конец этого дня */
  history: Record<string, number>
  /** Последний день, чей итог уже применён к baseValue */
  lastProcessedDate: string
}

export interface RewardCondition {
  /** Порог шкалы в процентах */
  threshold: number
  /** Сколько дней подряд держать шкалу не ниже порога */
  days: number
}

export type RewardStatus = 'active' | 'earned' | 'claimed'

export interface Reward {
  id: string
  title: string
  description: string
  condition: RewardCondition
  status: RewardStatus
  earnedAt: string | null
  claimedAt: string | null
  createdAt: string
}

export interface ResolveMechanics {
  /** Прирост шкалы за день, закрытый на 100% */
  fullDayGain: number
  /** Штраф за полностью пропущенный день */
  missPenalty: number
  /** Доля выполненных задач, начиная с которой частичный день даёт прирост */
  partialThreshold: number
  /** Множитель прироста за частично выполненный день */
  partialGainFactor: number
  /** Множитель штрафа за слабо выполненный день */
  partialPenaltyFactor: number
}

export type ThemeId = 'flame' | 'aurora' | 'emerald'

export interface Settings {
  mechanics: ResolveMechanics
  /** Час, в который начинается новый день (0 = полночь, 3 = 03:00 и т.п.) */
  dayEndHour: number
  theme: ThemeId
  effectsEnabled: boolean
  soundEnabled: boolean
  vibrationEnabled: boolean
}

export const SCHEMA_VERSION = 2

export interface AppData {
  schemaVersion: typeof SCHEMA_VERSION
  tasks: Task[]
  log: CompletionLog
  resolve: ResolveState
  rewards: Reward[]
  settings: Settings
}

export const WEEKDAYS: { day: Weekday; short: string; full: string }[] = [
  { day: 1, short: 'Пн', full: 'Понедельник' },
  { day: 2, short: 'Вт', full: 'Вторник' },
  { day: 3, short: 'Ср', full: 'Среда' },
  { day: 4, short: 'Чт', full: 'Четверг' },
  { day: 5, short: 'Пт', full: 'Пятница' },
  { day: 6, short: 'Сб', full: 'Суббота' },
  { day: 7, short: 'Вс', full: 'Воскресенье' },
]

export const TASK_COLORS = [
  '#ff7a1a',
  '#ffc53d',
  '#10b981',
  '#22d3ee',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#f43f5e',
] as const

export const TASK_EMOJIS = [
  '💪', '🏃', '🧘', '📖', '✍️', '💻', '🎯', '🧠',
  '💧', '🥗', '😴', '🌅', '🦷', '🚿', '🧹', '🛏️',
  '🎸', '🎨', '🗣️', '💊', '🚭', '📵', '💰', '🐶',
  '🌿', '☀️', '🔥', '⚡', '⭐', '🏆', '❤️', '🧊',
] as const
