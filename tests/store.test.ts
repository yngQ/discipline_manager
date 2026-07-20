import { beforeEach, describe, expect, it } from 'vitest'
import { yesterdayKey } from '../src/engine/resolve'
import { createDefaultData, DEFAULT_SETTINGS } from '../src/storage/defaults'
import { todayKeyOf, useAppStore } from '../src/store/useAppStore'
import type { Reward, Task } from '../src/types'

describe('application store guards', () => {
  beforeEach(() => {
    localStorage.clear()
    useAppStore.setState({ ...createDefaultData(), barCollapsed: false })
  })

  it('resets domain and UI state', () => {
    useAppStore.setState({ barCollapsed: true })
    useAppStore.getState().resetAll()
    expect(useAppStore.getState().barCollapsed).toBe(false)
    expect(useAppStore.getState().tasks).toEqual([])
  })

  it('refreshes rewards after task edits', () => {
    const today = todayKeyOf(DEFAULT_SETTINGS)
    const yesterday = yesterdayKey(today)
    const task: Task = {
      id: 'task',
      title: 'Задача',
      emoji: '✅',
      color: '#ff7a1a',
      schedule: { type: 'daily' },
      order: 0,
      createdDay: today,
      archivedDay: null,
      activeRanges: [{ from: today, to: null }],
    }
    const reward: Reward = {
      id: 'reward',
      title: 'Награда',
      description: '',
      condition: { threshold: 80, days: 1 },
      status: 'active',
      earnedAt: null,
      claimedAt: null,
      createdAt: new Date().toISOString(),
    }
    useAppStore.setState({
      tasks: [task],
      log: { [today]: { task: true } },
      resolve: {
        baseValue: 75,
        history: { [yesterday]: 75 },
        lastProcessedDate: yesterday,
      },
      rewards: [reward],
      settings: DEFAULT_SETTINGS,
    })

    useAppStore.getState().updateTask('task', { title: 'Обновлённая задача' })
    expect(useAppStore.getState().rewards[0].status).toBe('earned')
  })

  it('only claims earned rewards and only edits active ones', () => {
    const active: Reward = {
      id: 'active',
      title: 'Активная',
      description: '',
      condition: { threshold: 90, days: 2 },
      status: 'active',
      earnedAt: null,
      claimedAt: null,
      createdAt: new Date().toISOString(),
    }
    const earned: Reward = {
      ...active,
      id: 'earned',
      title: 'Заработанная',
      status: 'earned',
      earnedAt: new Date().toISOString(),
    }
    useAppStore.setState({ rewards: [active, earned] })

    useAppStore.getState().claimReward('active')
    useAppStore.getState().updateReward('earned', { title: 'Нельзя изменить' })
    expect(useAppStore.getState().rewards[0].status).toBe('active')
    expect(useAppStore.getState().rewards[1].title).toBe('Заработанная')

    useAppStore.getState().claimReward('earned')
    expect(useAppStore.getState().rewards[1].status).toBe('claimed')
  })
})
