import { useEffect, useRef, useState } from 'react'
import { getAnimationDuration, useGameMotionPreferences } from '@/settings/gamePreferences'
import { playSfx } from '@/utils/soundManager'
import { EvolutionView } from '@/scenes/EvoluzioneScene'
import { EVOLUTION_MORPH_MS } from '@/scenes/evolutionChoreography'

export interface BattleEvolution { key: string; oldSpecieId: number; newSpecieId: number; nome: string; nuovoNome: string; livello: number }

/**
 * Evoluzione in battaglia (5 dicembre 2026, richieste dell'utente): la stessa scena dell'evoluzione classica
 * (`EvolutionView`, con «Evolvi!», metamorfosi, lampo e «Continua»), sopra la battaglia. La battaglia resta
 * montata sotto, con HP, turno e cronaca intatti; riprende quando si chiude la scena.
 */
export function BattleEvolutionCutscene({ evolution, onDone }: { evolution: BattleEvolution; onDone: () => void }) {
  const { reducedMotion } = useGameMotionPreferences()
  const [fase, setFase] = useState<'pre' | 'morphing' | 'post'>('pre')
  const timer = useRef<number | null>(null)
  useEffect(() => () => { if (timer.current !== null) window.clearTimeout(timer.current) }, [])

  const avvia = () => {
    if (fase !== 'pre') return
    if (!reducedMotion) playSfx('evolution.charge', { rate: Math.max(0.8, Math.min(1.6, EVOLUTION_MORPH_MS / Math.max(1, getAnimationDuration(EVOLUTION_MORPH_MS)))) })
    setFase('morphing')
    timer.current = window.setTimeout(() => {
      playSfx('jingle.evolution')
      setFase('post')
      timer.current = null
    }, reducedMotion ? 0 : getAnimationDuration(EVOLUTION_MORPH_MS))
  }

  return (
    <div className="battle-evolution-cutscene" role="dialog" aria-modal="true" aria-label={`${evolution.nome} si evolve`} data-battle-evolution={evolution.newSpecieId}>
      <EvolutionView fase={fase} oldSpecieId={evolution.oldSpecieId} newSpecieId={evolution.newSpecieId} nome={evolution.nome}
        livello={evolution.livello} indice={0} totale={1} onStart={avvia} onContinue={() => { if (fase === 'post') onDone() }} continueLabel="Continua" />
    </div>
  )
}
