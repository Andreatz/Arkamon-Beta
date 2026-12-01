import { writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ALLENATORI, INCONTRI } from '@/data'
import { buildBalanceReport, DEFAULT_BALANCE_OPTIONS, renderBalanceMarkdown } from './balanceReport'

/**
 * Generatore del rapporto: gira solo con `npm run balance:report` (o con BALANCE_REPORT=<percorso>),
 * mai nella suite normale. BALANCE_RUNS cambia il numero di lotte per stima.
 */
const output = process.env.BALANCE_REPORT
  ?? (process.env.npm_lifecycle_event === 'balance:report' ? 'docs/bilanciamento.md' : undefined)
describe.skipIf(!output)('rapporto di bilanciamento', () => {
  it('scrive il rapporto', () => {
    const runs = Number(process.env.BALANCE_RUNS) || DEFAULT_BALANCE_OPTIONS.runs
    const report = buildBalanceReport(ALLENATORI, INCONTRI, { ...DEFAULT_BALANCE_OPTIONS, runs })
    const date = process.env.BALANCE_DATE ?? new Date().toISOString().slice(0, 10)
    writeFileSync(output!, renderBalanceMarkdown(report, date))
    if (process.env.BALANCE_JSON) writeFileSync(process.env.BALANCE_JSON, `${JSON.stringify(report, null, 2)}\n`)
    expect(report.trainers.length).toBeGreaterThan(0)
  }, 3_600_000)
})
