import { format } from 'date-fns'
import type { AppData } from '../types'
import { SCHEMA_VERSION } from '../types'
import { DEFAULT_SETTINGS } from './defaults'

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
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'Файл не является корректным JSON' }
  }
  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, error: 'Неверная структура файла' }
  }
  const obj = raw as Record<string, unknown>
  if (obj.schemaVersion !== SCHEMA_VERSION) {
    return { ok: false, error: 'Файл создан несовместимой версией приложения' }
  }
  if (!Array.isArray(obj.tasks) || !Array.isArray(obj.rewards)) {
    return { ok: false, error: 'В файле нет данных о задачах' }
  }
  if (typeof obj.log !== 'object' || obj.log === null) {
    return { ok: false, error: 'В файле нет истории отметок' }
  }
  const resolve = obj.resolve as Record<string, unknown> | null
  if (
    typeof resolve !== 'object' ||
    resolve === null ||
    typeof resolve.baseValue !== 'number' ||
    typeof resolve.lastProcessedDate !== 'string'
  ) {
    return { ok: false, error: 'В файле нет данных шкалы решимости' }
  }

  const data: AppData = {
    schemaVersion: SCHEMA_VERSION,
    tasks: obj.tasks as AppData['tasks'],
    log: obj.log as AppData['log'],
    resolve: {
      baseValue: resolve.baseValue as number,
      history: (resolve.history ?? {}) as Record<string, number>,
      lastProcessedDate: resolve.lastProcessedDate as string,
    },
    rewards: obj.rewards as AppData['rewards'],
    settings: {
      ...DEFAULT_SETTINGS,
      ...((obj.settings ?? {}) as Partial<AppData['settings']>),
      mechanics: {
        ...DEFAULT_SETTINGS.mechanics,
        ...(((obj.settings as Record<string, unknown> | undefined)?.mechanics ?? {}) as object),
      },
    },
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
      resolveValue: data.resolve.baseValue,
    },
  }
}
