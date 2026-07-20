import type { AppData, Settings } from '../types'
import { SCHEMA_VERSION } from '../types'
import { getDayKey, yesterdayKey } from '../engine/resolve'

export const DEFAULT_SETTINGS: Settings = {
  mechanics: {
    fullDayGain: 8,
    missPenalty: 15,
    partialThreshold: 0.5,
    partialGainFactor: 0.5,
    partialPenaltyFactor: 0.5,
  },
  dayEndHour: 0,
  theme: 'flame',
  effectsEnabled: true,
  soundEnabled: true,
  vibrationEnabled: true,
}

export function createDefaultData(): AppData {
  const todayKey = getDayKey(new Date(), DEFAULT_SETTINGS.dayEndHour)
  return {
    schemaVersion: SCHEMA_VERSION,
    tasks: [],
    log: {},
    resolve: {
      baseValue: 50,
      history: {},
      // Первый обработанный день — логическое вчера, чтобы дни до установки не считались пропущенными
      lastProcessedDate: yesterdayKey(todayKey),
    },
    rewards: [],
    settings: DEFAULT_SETTINGS,
  }
}
