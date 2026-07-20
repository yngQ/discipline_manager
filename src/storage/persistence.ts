import type { AppData, Settings } from '../types'
import { SCHEMA_VERSION } from '../types'
import { createDefaultData, DEFAULT_SETTINGS } from './defaults'

export interface PersistedAppState extends AppData {
  barCollapsed: boolean
}

export function mergeSettings(raw: Partial<Settings> | undefined): Settings {
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    mechanics: {
      ...DEFAULT_SETTINGS.mechanics,
      ...raw?.mechanics,
    },
    vibrationEnabled: raw?.vibrationEnabled ?? DEFAULT_SETTINGS.vibrationEnabled,
  }
}

/** Миграция старых persisted-state v1 и защита от частично повреждённых данных. */
export function migratePersistedState(raw: unknown): PersistedAppState {
  const defaults = createDefaultData()
  const source =
    typeof raw === 'object' && raw !== null
      ? (raw as Partial<PersistedAppState>)
      : {}
  const tasks = Array.isArray(source.tasks)
    ? source.tasks.map((task) => ({
        ...task,
        activeRanges:
          Array.isArray(task.activeRanges) && task.activeRanges.length > 0
            ? task.activeRanges
            : [{ from: task.createdDay, to: task.archivedDay }],
      }))
    : defaults.tasks

  return {
    schemaVersion: SCHEMA_VERSION,
    tasks,
    log:
      typeof source.log === 'object' && source.log !== null
        ? source.log
        : defaults.log,
    resolve:
      typeof source.resolve === 'object' && source.resolve !== null
        ? source.resolve
        : defaults.resolve,
    rewards: Array.isArray(source.rewards) ? source.rewards : defaults.rewards,
    settings: mergeSettings(source.settings),
    barCollapsed: source.barCollapsed ?? false,
  }
}
