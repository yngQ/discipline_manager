import { format, isValid, parseISO, subYears } from 'date-fns'
import { z } from 'zod'
import type { AppData } from '../types'
import { SCHEMA_VERSION } from '../types'
import {
  getDayKey,
  liveResolveValue,
  processRollover,
} from '../engine/resolve'
import { mergeSettings } from './persistence'

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024
const MAX_ITEMS = 10_000

const dateKeySchema = z.string().refine(
  (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const parsed = parseISO(value)
    return isValid(parsed) && format(parsed, 'yyyy-MM-dd') === value
  },
  { message: 'Некорректная дата' },
)

const nullableDateKeySchema = dateKeySchema.nullable()
const isoDateTimeSchema = z.iso.datetime()
const idSchema = z.string().min(1).max(100)
const weekdaySchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal(7),
])

const scheduleSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('daily') }),
  z.object({
    type: z.literal('weekly'),
    days: z
      .array(weekdaySchema)
      .min(1)
      .max(7)
      .refine((days) => new Set(days).size === days.length, {
        message: 'Дни недели не должны повторяться',
      }),
  }),
])

const activeRangeSchema = z
  .object({
    from: dateKeySchema,
    to: nullableDateKeySchema,
  })
  .refine((range) => range.to === null || range.to >= range.from, {
    message: 'Конец периода активности раньше его начала',
  })

const taskSchema = z
  .object({
    id: idSchema,
    title: z.string().min(1).max(200),
    emoji: z.string().min(1).max(32),
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
    schedule: scheduleSchema,
    order: z.number().int().min(0).max(MAX_ITEMS),
    createdDay: dateKeySchema,
    archivedDay: nullableDateKeySchema,
    activeRanges: z.array(activeRangeSchema).min(1).max(100).optional(),
  })
  .refine(
    (task) => task.archivedDay === null || task.archivedDay >= task.createdDay,
    { message: 'Дата архивации раньше даты создания', path: ['archivedDay'] },
  )
  .refine(
    (task) => !task.activeRanges || task.activeRanges[0]?.from === task.createdDay,
    { message: 'Первый период активности не совпадает с датой создания' },
  )
  .refine(
    (task) => {
      if (!task.activeRanges) return true
      const lastRange = task.activeRanges.at(-1)
      return task.archivedDay === null
        ? lastRange?.to === null
        : lastRange?.to === task.archivedDay
    },
    { message: 'Последний период активности не согласован с архивом' },
  )

const rewardSchema = z.object({
  id: idSchema,
  title: z.string().min(1).max(200),
  description: z.string().max(2_000),
  condition: z.object({
    threshold: z.number().int().min(0).max(100),
    days: z.number().int().min(1).max(365),
  }),
  status: z.enum(['active', 'earned', 'claimed']),
  earnedAt: isoDateTimeSchema.nullable(),
  claimedAt: isoDateTimeSchema.nullable(),
  createdAt: isoDateTimeSchema,
})

const dayLogSchema = z.record(idSchema, z.boolean())
const historySchema = z.record(dateKeySchema, z.number().int().min(0).max(100))

const appDataSchema = z.object({
  app: z.literal('resolve'),
  schemaVersion: z.union([z.literal(1), z.literal(SCHEMA_VERSION)]),
  tasks: z
    .array(taskSchema)
    .max(MAX_ITEMS)
    .refine((tasks) => new Set(tasks.map((task) => task.id)).size === tasks.length, {
      message: 'Идентификаторы задач не должны повторяться',
    }),
  log: z.record(dateKeySchema, dayLogSchema),
  resolve: z.object({
    baseValue: z.number().int().min(0).max(100),
    history: historySchema,
    lastProcessedDate: dateKeySchema,
  }),
  rewards: z
    .array(rewardSchema)
    .max(MAX_ITEMS)
    .refine(
      (rewards) => new Set(rewards.map((reward) => reward.id)).size === rewards.length,
      { message: 'Идентификаторы наград не должны повторяться' },
    ),
  settings: z.object({
    mechanics: z.object({
      fullDayGain: z.number().int().min(0).max(100),
      missPenalty: z.number().int().min(0).max(100),
      partialThreshold: z.number().min(0.1).max(0.9).default(0.5),
      partialGainFactor: z.number().min(0).max(1).default(0.5),
      partialPenaltyFactor: z.number().min(0).max(1).default(0.5),
    }),
    dayEndHour: z.number().int().min(0).max(23),
    theme: z.enum(['flame', 'aurora', 'emerald']),
    effectsEnabled: z.boolean(),
    soundEnabled: z.boolean(),
    vibrationEnabled: z.boolean().default(true),
  }),
})

/** Формат файла экспорта: AppData + метаданные */
interface ExportFile extends AppData {
  exportedAt: string
  app: 'resolve'
}

export function downloadExport(data: AppData) {
  const file: ExportFile = {
    ...data,
    app: 'resolve',
    exportedAt: new Date().toISOString(),
  }
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `resolve-backup-${format(new Date(), 'yyyy-MM-dd')}.json`
  a.click()
  URL.revokeObjectURL(url)
}

export interface ImportSummary {
  tasksCount: number
  daysCount: number
  firstDay: string | null
  rewardsCount: number
  resolveValue: number
}

export type ImportResult =
  | { ok: true; data: AppData; summary: ImportSummary }
  | { ok: false; error: string }

export function parseImport(text: string): ImportResult {
  if (new Blob([text]).size > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'Файл слишком большой (максимум 5 МБ)' }
  }

  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'Файл не является корректным JSON' }
  }

  if (
    typeof raw === 'object' &&
    raw !== null &&
    'schemaVersion' in raw &&
    raw.schemaVersion !== 1 &&
    raw.schemaVersion !== SCHEMA_VERSION
  ) {
    return { ok: false, error: 'Файл создан несовместимой версией приложения' }
  }

  const parsed = appDataSchema.safeParse(raw)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    const field = issue?.path.length ? ` (${issue.path.join('.')})` : ''
    return { ok: false, error: `Неверная структура файла${field}` }
  }

  const oldestAllowed = format(subYears(new Date(), 10), 'yyyy-MM-dd')
  if (parsed.data.resolve.lastProcessedDate < oldestAllowed) {
    return {
      ok: false,
      error: 'Дата последнего пересчёта слишком старая — импорт отменён',
    }
  }

  const taskIds = new Set(parsed.data.tasks.map((task) => task.id))
  const logEntries = Object.entries(parsed.data.log)
  if (logEntries.length > MAX_ITEMS) {
    return { ok: false, error: 'В файле слишком много дней истории' }
  }
  for (const [, dayLog] of logEntries) {
    if (Object.keys(dayLog).some((taskId) => !taskIds.has(taskId))) {
      return { ok: false, error: 'История содержит неизвестные задачи' }
    }
  }

  const last = parsed.data.resolve.lastProcessedDate
  const historyKeys = Object.keys(parsed.data.resolve.history)
  if (historyKeys.some((key) => key > last)) {
    return { ok: false, error: 'История шкалы содержит даты после последнего пересчёта' }
  }
  const lastHistoryValue = parsed.data.resolve.history[last]
  if (
    lastHistoryValue !== undefined &&
    lastHistoryValue !== parsed.data.resolve.baseValue
  ) {
    return { ok: false, error: 'Значение шкалы не совпадает с историей пересчёта' }
  }

  const settings = mergeSettings(parsed.data.settings)
  const today = getDayKey(new Date(), settings.dayEndHour)
  if (last >= today) {
    return { ok: false, error: 'Дата последнего пересчёта находится в будущем' }
  }

  const tasks = parsed.data.tasks.map((task) => ({
    ...task,
    activeRanges:
      task.activeRanges ?? [{ from: task.createdDay, to: task.archivedDay }],
  }))
  const resolved = processRollover(
    parsed.data.resolve,
    tasks,
    parsed.data.log,
    settings.mechanics,
    today,
  )
  const data: AppData = {
    schemaVersion: SCHEMA_VERSION,
    tasks,
    log: parsed.data.log,
    resolve: resolved,
    rewards: parsed.data.rewards,
    settings,
  }

  const dayKeys = Object.keys(data.log).sort()
  return {
    ok: true,
    data,
    summary: {
      tasksCount: data.tasks.filter((t) => !t.archivedDay).length,
      daysCount: dayKeys.length,
      firstDay: dayKeys[0] ?? null,
      rewardsCount: data.rewards.length,
      resolveValue: liveResolveValue(
        data.resolve,
        data.tasks,
        data.log,
        data.settings.mechanics,
        today,
      ),
    },
  }
}
