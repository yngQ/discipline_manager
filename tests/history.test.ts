import { describe, expect, it } from 'vitest'
import {
  heatmapNeighbor,
  heatmapTableRows,
  resolveInspectKey,
  resolveSelectedKey,
  type HeatmapDayCell,
} from '../src/pages/historyHeatmap'

function cell(
  partial: Partial<HeatmapDayCell> & Pick<HeatmapDayCell, 'key'>,
): HeatmapDayCell {
  return {
    future: false,
    isToday: false,
    ratio: null,
    ...partial,
  }
}

describe('heatmapTableRows', () => {
  it('drops future days even when ratio is set', () => {
    const weeks: HeatmapDayCell[][] = [
      [
        cell({ key: '2026-08-07', ratio: 0.5, isToday: true }),
        cell({ key: '2026-08-08', ratio: 0, future: true }),
        cell({ key: '2026-08-09', ratio: 0, future: true }),
      ],
    ]

    expect(heatmapTableRows(weeks).map((day) => day.key)).toEqual(['2026-08-07'])
  })

  it('keeps null ratio days and returns newest first', () => {
    const weeks: HeatmapDayCell[][] = [
      [
        cell({ key: '2026-07-21', ratio: 1 }),
        cell({ key: '2026-07-22', ratio: null }),
        cell({ key: '2026-07-23', ratio: 0.67 }),
      ],
    ]

    expect(heatmapTableRows(weeks).map((day) => [day.key, day.ratio])).toEqual([
      ['2026-07-23', 0.67],
      ['2026-07-22', null],
      ['2026-07-21', 1],
    ])
  })
})

describe('heatmapNeighbor', () => {
  const weeks: HeatmapDayCell[][] = [
    [
      cell({ key: '2026-08-03', ratio: 1 }),
      cell({ key: '2026-08-04', ratio: null }),
    ],
    [
      cell({ key: '2026-08-10', ratio: 0.5 }),
      cell({ key: '2026-08-11', future: true, ratio: 0 }),
    ],
  ]

  it('moves across weeks and days within bounds', () => {
    expect(heatmapNeighbor(weeks, '2026-08-03', 1, 0)?.key).toBe('2026-08-10')
    expect(heatmapNeighbor(weeks, '2026-08-03', 0, 1)?.key).toBe('2026-08-04')
  })

  it('returns null for future or out-of-range neighbors', () => {
    expect(heatmapNeighbor(weeks, '2026-08-10', 0, 1)).toBeNull()
    expect(heatmapNeighbor(weeks, '2026-08-03', -1, 0)).toBeNull()
    expect(heatmapNeighbor(weeks, 'missing', 1, 0)).toBeNull()
  })
})

describe('resolveInspectKey', () => {
  it('keeps keyboard focus after hover clears while container is focused', () => {
    expect(
      resolveInspectKey({
        hoverKey: null,
        focusKey: '2026-08-01',
        pinnedKey: null,
        containerFocused: true,
        fallbackKey: '2026-08-07',
      }),
    ).toBe('2026-08-01')
  })

  it('prefers hover, then focus, then pin, then fallback', () => {
    expect(
      resolveInspectKey({
        hoverKey: 'h',
        focusKey: 'f',
        pinnedKey: 'p',
        containerFocused: true,
        fallbackKey: 'd',
      }),
    ).toBe('h')
    expect(
      resolveInspectKey({
        hoverKey: null,
        focusKey: 'f',
        pinnedKey: 'p',
        containerFocused: true,
        fallbackKey: 'd',
      }),
    ).toBe('f')
    expect(
      resolveInspectKey({
        hoverKey: null,
        focusKey: 'f',
        pinnedKey: 'p',
        containerFocused: false,
        fallbackKey: 'd',
      }),
    ).toBe('p')
    expect(
      resolveInspectKey({
        hoverKey: null,
        focusKey: null,
        pinnedKey: null,
        containerFocused: false,
        fallbackKey: 'd',
      }),
    ).toBe('d')
  })
})

describe('resolveSelectedKey', () => {
  it('follows active key while focused so selected matches activedescendant', () => {
    expect(
      resolveSelectedKey({
        pinnedKey: 'p',
        activeKey: 'a',
        containerFocused: true,
      }),
    ).toBe('a')
    expect(
      resolveSelectedKey({
        pinnedKey: null,
        activeKey: 'a',
        containerFocused: true,
      }),
    ).toBe('a')
  })

  it('keeps pin after blur, otherwise no selection', () => {
    expect(
      resolveSelectedKey({
        pinnedKey: 'p',
        activeKey: 'a',
        containerFocused: false,
      }),
    ).toBe('p')
    expect(
      resolveSelectedKey({
        pinnedKey: null,
        activeKey: 'a',
        containerFocused: false,
      }),
    ).toBeNull()
  })
})

describe('inspect + select interaction scenarios', () => {
  it('after mouseLeave while focused, detail stays on focus and selected matches it', () => {
    const focusKey = '2026-08-01'
    const pinnedKey = '2026-07-20'
    const inspect = resolveInspectKey({
      hoverKey: null,
      focusKey,
      pinnedKey,
      containerFocused: true,
      fallbackKey: '2026-08-07',
    })
    const selected = resolveSelectedKey({
      pinnedKey,
      activeKey: inspect,
      containerFocused: true,
    })
    expect(inspect).toBe(focusKey)
    expect(selected).toBe(focusKey)
  })

  it('after blur, detail falls back to pin and selected stays on pin', () => {
    const focusKey = '2026-08-01'
    const pinnedKey = '2026-07-20'
    const inspect = resolveInspectKey({
      hoverKey: null,
      focusKey,
      pinnedKey,
      containerFocused: false,
      fallbackKey: '2026-08-07',
    })
    const selected = resolveSelectedKey({
      pinnedKey,
      activeKey: focusKey,
      containerFocused: false,
    })
    expect(inspect).toBe(pinnedKey)
    expect(selected).toBe(pinnedKey)
  })
})
