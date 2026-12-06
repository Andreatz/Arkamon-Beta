import { describe, expect, it } from 'vitest'
import { GYM_ATTEMPTS, gymAttemptsExhausted, gymLosses, recordGymLoss } from '../gymAttempts'

const player = { allenatoriSconfitti: new Set<number>() }
describe('tentativi per la medaglia (6 dicembre 2026)', () => {
  it('due sconfitte contro un capopalestra chiudono la palestra; gli altri allenatori non contano', () => {
    expect(GYM_ATTEMPTS).toBe(2)
    const once = recordGymLoss(player, 203)
    expect(gymLosses(once, 203)).toBe(1)
    expect(gymAttemptsExhausted(once, 203)).toBe(false)
    const twice = recordGymLoss(once, 203)
    expect(gymAttemptsExhausted(twice, 203)).toBe(true)
    expect(recordGymLoss(player, 240)).toBe(player)
    expect(gymAttemptsExhausted({ ...twice, allenatoriSconfitti: new Set([203]) }, 203)).toBe(false)
  })
})
