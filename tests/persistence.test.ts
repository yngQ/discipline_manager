import { describe, expect, it } from 'vitest'
import { migratePersistedState } from '../src/storage/persistence'

describe('persisted state migration', () => {
  it('migrates schema v1 settings and task activity', () => {
    const migrated = migratePersistedState({
      schemaVersion: 1,
      tasks: [
        {
          id: 'task',
          title: 'Задача',
          emoji: '✅',
          color: '#ff7a1a',
          schedule: { type: 'daily' },
          order: 0,
          createdDay: '2026-01-01',
          archivedDay: '2026-01-05',
        },
      ],
      log: {},
      resolve: {
        baseValue: 50,
        history: {},
        lastProcessedDate: '2025-12-31',
      },
      rewards: [],
      settings: {
        mechanics: { fullDayGain: 8, missPenalty: 15 },
        dayEndHour: 0,
        theme: 'flame',
        effectsEnabled: true,
        soundEnabled: true,
      },
    })

    expect(migrated.schemaVersion).toBe(2)
    expect(migrated.settings.mechanics.partialThreshold).toBe(0.5)
    expect(migrated.settings.vibrationEnabled).toBe(true)
    expect(migrated.tasks[0].activeRanges).toEqual([
      { from: '2026-01-01', to: '2026-01-05' },
    ])
  })
})
