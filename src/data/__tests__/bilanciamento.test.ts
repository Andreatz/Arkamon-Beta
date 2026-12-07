import { describe, expect, it } from 'vitest'
import {
  calcolaVariazioneMonete,
  DURATA_STATO,
} from '@engine/battleEngine'
import {
  ALLENATORI,
  INCONTRI,
  MAPPE,
  MOSSE,
} from '@data/index'
import {
  PROGRESSIONE_MAPPE,
  SOGLIE_EFFETTI_SPECIALI,
} from '@data/bilanciamento'

describe('bilanciamento progressione', () => {
  it('copre tutte le mappe storiche nello stesso ordine di mappe.json', () => {
    expect(PROGRESSIONE_MAPPE).toEqual(MAPPE.map((m) => m.nome))
  })

  it('ogni allenatore del Database ha una squadra con livelli validi', () => {
    for (const allenatore of ALLENATORI) {
      const livelli = allenatore.squadra.map((p) => p.livello)
      expect(livelli.length, `Squadra vuota: ${allenatore.id}`).toBeGreaterThan(0)
      expect(livelli.length).toBeLessThanOrEqual(6)
      expect(Math.min(...livelli)).toBeGreaterThanOrEqual(5)
      expect(Math.max(...livelli)).toBeLessThanOrEqual(100)
    }
  })

  it('mantiene i capipalestra in crescita lungo la progressione', () => {
    const gymAces = ALLENATORI.filter((a) => a.tipo === 'Capopalestra').map(
      (a) => Math.max(...a.squadra.map((p) => p.livello))
    )

    for (let i = 1; i < gymAces.length; i++) {
      expect(gymAces[i]).toBeGreaterThan(gymAces[i - 1])
    }
  })
})

describe('bilanciamento incontri selvatici (Database)', () => {
  it('ogni luogo con incontri è sulla mappa o è il Percorso 15', () => {
    const luoghi = new Set([...MAPPE.map((m) => m.nome), 'Percorso_15'])
    for (const incontro of INCONTRI) expect(luoghi.has(incontro.luogo), incontro.luogo).toBe(true)
  })

  it('i livelli degli incontri sono validi e ordinati', () => {
    for (const incontro of INCONTRI) {
      expect(incontro.livelloMin).toBeGreaterThanOrEqual(5)
      expect(incontro.livelloMax).toBeLessThanOrEqual(100)
      expect(incontro.livelloMin).toBeLessThanOrEqual(incontro.livelloMax)
    }
  })

  it('ogni cespuglio offre almeno un incontro Comune', () => {
    const cespugli = new Set(INCONTRI.map((i) => `${i.luogo}:${i.cespuglio}`))
    for (const key of cespugli) {
      const [luogo, cespuglio] = key.split(':')
      expect(INCONTRI.some((i) => i.luogo === luogo && i.cespuglio === cespuglio && i.probabilita === 'Comune'), key).toBe(true)
    }
  })
})

describe('bilanciamento economia', () => {
  it('ogni allenatore ha il guadagno e la perdita del proprio incontro', () => {
    for (const trainer of ALLENATORI) {
      expect(trainer.guadagno).toBeGreaterThanOrEqual(0)
      expect(trainer.perdita).toBeLessThanOrEqual(0)
    }
  })

  it.each([[201, 'NPC', 50, -25], [231, 'PVP', 1380, -690], [233, 'Capopalestra', 1520, -760]] as const)(
    'usa i valori del Database per l’allenatore %i', (id, type, win, loss) => {
      const trainer = ALLENATORI.find((a) => a.id === id)!
      expect(calcolaVariazioneMonete('vittoria', type, trainer)).toBe(win)
      expect(calcolaVariazioneMonete('sconfitta', type, trainer)).toBe(loss)
    },
  )
})

describe('bilanciamento stati, cure e Supreme', () => {
  it('mantiene durate stato entro soglie compatte', () => {
    expect(DURATA_STATO.Confuso).toBe(2)
    expect(DURATA_STATO.Addormentato).toBe(3)
    expect(DURATA_STATO.Avvelenato).toBe(-1)
  })

  it('limita cure percentuali, status value e autodanno Supreme', () => {
    for (const mossa of MOSSE) {
      if (mossa.effetto === 'CURA_PCT') {
        expect(mossa.valoreEffetto).toBeGreaterThanOrEqual(
          SOGLIE_EFFETTI_SPECIALI.curaPctMin
        )
        expect(mossa.valoreEffetto).toBeLessThanOrEqual(
          SOGLIE_EFFETTI_SPECIALI.curaPctMax
        )
      }

      if (
        !mossa.soloStato && (
        mossa.effetto === 'CONFUSIONE' ||
        mossa.effetto === 'SONNO' ||
        mossa.effetto === 'VELENO')
      ) {
        expect(mossa.valoreEffetto).toBeGreaterThanOrEqual(
          SOGLIE_EFFETTI_SPECIALI.statoValoreMin
        )
        expect(mossa.valoreEffetto).toBeLessThanOrEqual(
          SOGLIE_EFFETTI_SPECIALI.statoValoreMax
        )
      }

      if (mossa.effetto === 'SUPREMA') {
        expect(mossa.valoreEffetto).toBe(
          SOGLIE_EFFETTI_SPECIALI.supremaAutodannoPct
        )
      }
    }
  })
})
