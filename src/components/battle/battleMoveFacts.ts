import { efficaciaTipo } from '@/data/index'
import { getMossaAlLivello, èMossaCura, èMossaSoloStato } from '@/engine/battleEngine'
import type { MossaDef, TipoPokemon } from '@/types'

const STATUS_LABELS: Record<string, string> = {
  PARALISI: 'Paralisi', SONNO: 'Sonno', CONFUSIONE: 'Confusione', VELENO: 'Veleno',
}

export function battleMoveFacts(move: MossaDef, level: number, defenderType?: TipoPokemon) {
  if (move.livelloMinimo && level < move.livelloMinimo) {
    return { label: `Dal Lv. ${move.livelloMinimo}`, detail: `Disponibile dal livello ${move.livelloMinimo}.`, kind: 'status' as const }
  }
  if (move.effetto === 'CURA_PARALISI') {
    return { label: 'Cura paralisi', detail: `Rimuove la paralisi da chi la usa. Nessun tiro offensivo.${move.priorita ? ' Priorità: da paralizzati si può usare prima dell\'avversario.' : ''}`, kind: 'heal' as const }
  }
  if (move.effetto === 'IMMUNITA') {
    const turns = move.valoreEffetto ?? 5
    return { label: `Immunità ${turns} turni`, detail: `Cura lo stato attuale e blocca i nuovi stati per ${turns} turni.`, kind: 'heal' as const }
  }
  if (move.effetto === 'DANNO_FISSO') {
    // 11 dicembre 2026 (Database): 1/valore degli HP massimi del bersaglio.
    const fraction = move.valoreEffetto ?? 6
    return { label: `1/${fraction} HP`, detail: `Toglie 1/${fraction} degli HP massimi del bersaglio, senza dadi né efficacia di tipo; non può diventare Suprema.`, kind: 'attack' as const }
  }
  if (move.effetto === 'CURA_VELENO') {
    const fraction = move.valoreEffetto ?? 6
    return { label: `Cura veleno · 1/${fraction} HP`, detail: `Rimuove il veleno e recupera 1/${fraction} degli HP massimi. Nessun tiro offensivo.${move.usiMassimi ? ` Al massimo ${move.usiMassimi} usi per lotta.` : ''}`, kind: 'heal' as const }
  }
  if (èMossaCura(move)) {
    const amount = move.valoreEffetto ?? 0
    const label = move.effetto === 'CURA_PCT' ? `Cura ${amount}% HP` : `Cura ${amount} HP`
    return { label, detail: `${label}. Non cura gli stati. Nessun tiro offensivo.${move.usiMassimi ? ` Al massimo ${move.usiMassimi} usi per lotta.` : ''}`, kind: 'heal' as const }
  }
  if (èMossaSoloStato(move)) {
    const name = move.effetto ? STATUS_LABELS[move.effetto] ?? move.effetto : 'Status'
    const accuracy = move.precisione ? ` Precisione ${move.precisione}/10 (d10).` : ''
    return { label: move.precisione ? `${name} · ${move.precisione}/10` : name, detail: `${name} al bersaglio. Nessun danno o tiro offensivo; non può diventare Suprema.${accuracy}`, kind: 'status' as const }
  }
  const { dadi, incremento } = getMossaAlLivello(move, level)
  const label = `${dadi}d6${incremento ? ` ${incremento > 0 ? '+' : '−'} ${Math.abs(incremento)}` : ''}`
  const multiplier = defenderType ? efficaciaTipo(move.tipo, defenderType) : undefined
  const effectiveness = multiplier === undefined ? '' : ` Efficacia contro ${defenderType}: ×${multiplier}.`
  return { label, detail: `${label}.${effectiveness} Suprema: danno doppio, poi contraccolpo di metà degli HP massimi.`, kind: 'attack' as const }
}

/**
 * Descrizione della mossa per la riga sopra i pulsanti (29 novembre 2026): cosa fa, senza
 * l'efficacia contro l'avversario.
 */
export function battleMoveDescription(move: MossaDef, level: number): string {
  const facts = battleMoveFacts(move, level)
  if (facts.kind !== 'attack' || move.effetto === 'DANNO_FISSO') return `${move.nome}: ${facts.detail}`
  const { dadi, incremento } = getMossaAlLivello(move, level)
  if (!dadi && !incremento) return `${move.nome}: attacco di tipo ${move.tipo}. A questo livello non infligge danni.`
  return `${move.nome}: attacco di tipo ${move.tipo}, ${facts.label} danni.`
}
