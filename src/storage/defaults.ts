import { format, subDays } from 'date-fns'
import type { AppData, Settings } from '../types'
import { SCHEMA_VERSION } from '../types'

export const DEFAULT_SETTINGS: Settings = {
  mechanics: {
    fullDayGain: 8,
    missPenalty: 15,
  },
  dayEndHour: 0,
  theme: 'flame',
  effectsEnabled: true,
  soundEnabled: true,
}

export function createDefaultData(): AppData {
  return {
    schemaVersion: SCHEMA_VERSION,
    tasks: [],
    log: {},
    resolve: {
      baseValue: 50,
      history: {},
      // Первый обработанный день — вчера, чтобы дни до установки не считались пропущенными
      lastProcessedDate: format(subDays(new Date(), 1), 'yyyy-MM-dd'),
    },
    rewards: [],
    settings: DEFAULT_SETTINGS,
  }
}
