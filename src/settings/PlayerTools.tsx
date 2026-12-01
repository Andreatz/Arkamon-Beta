import { lazy, Suspense, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { GameDialog } from '@/components/ui/GameDialog'
import { GameButton } from '@/components/ui/GameButton'
import { SaveRecoveryNotice } from '@/save/SaveRecoveryNotice'
import { useGameStore } from '@/store/gameStore'
import type { SceneId } from '@/types'
import { useGlobalLauncherHidden } from './launcherVisibility'
import { TeamRuleNotice } from './TeamRuleNotice'
import { isPlayerUiScreen, PLAYER_UI_OPEN_EVENT, type PlayerUiAuxiliary, type PlayerUiOpenRequest } from '@/player-ui/navigation'
import { useInteractionStore } from '@/interactions/interactionStore'
import { shopAvailabilityMessage } from '@/shop/purchase'
import './playerToolsLauncher.css'

/** Scene di gioco in cui Esc apre il menù «Partita» (fase U6). Le altre usano Esc per tornare indietro. */
const ESCAPE_MENU_SCENES = new Set<SceneId>(['mappa-principale', 'citta', 'battaglia'])

// Budget di avvio: l'erba dell'incontro resta montata, ma in un pezzo separato dal titolo.
const GrassOpeningOverlay = lazy(() => import('@/motion/encounter/GrassOpening').then(module => ({ default: module.GrassOpeningOverlay })))
// Budget di avvio: l'annuncio della fusione si carica solo quando serve.
const FusionNotice = lazy(() => import('@/components/fusion/FusionNotice').then(module => ({ default: module.FusionNotice })))
const InteractionNoticeDialog = lazy(() => import('@/interactions/InteractionNoticeDialog').then(module => ({ default: module.InteractionNoticeDialog })))
const PlayerUi = lazy(() => import('@/player-ui/PlayerUi').then(module => ({ default: module.PlayerUi })))
export function PlayerTools() {
  const [open, setOpen] = useState(false)
  // Fase U6: nella mappa locale il comando «Partita» sta nella scheda del punto. Il pulsante globale
  // è smontato solo mentre quella scena è montata (Start del gamepad apre il menù via evento).
  const launcherHidden = useGlobalLauncherHidden()
  const fusionPending = useGameStore(state => (state.avvisoFusione?.length ?? 0) > 0)
  const interactionNoticePending = useGameStore(state => (state.avvisoInterazione?.length ?? 0) > 0)
  const [request, setRequest] = useState<PlayerUiOpenRequest & { auxiliary?: PlayerUiAuxiliary; revision: number }>({ screen: 'partita', revision: 0 })
  useEffect(() => {
    const handleOpen = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail
      if (!detail || typeof detail !== 'object') return
      const raw = detail as Partial<PlayerUiOpenRequest>
      if (!isPlayerUiScreen(raw.screen)) return
      if (raw.screen === 'negozio' && (typeof raw.shopInteractionId !== 'string' || !raw.shopInteractionId.trim()
        || (raw.playerId !== 1 && raw.playerId !== 2))) return
      if (raw.screen === 'negozio') {
        const state = useGameStore.getState()
        const location = state.scenaCorrente.payload?.luogo
        if (typeof location !== 'string' || state.challengeContext || shopAvailabilityMessage(state, raw.playerId as 1 | 2, location,
          { interactionId: raw.shopInteractionId, interactions: useInteractionStore.getState().interactions })) return
      }
      setRequest(previous => ({ screen: raw.screen!, playerId: raw.playerId === 1 || raw.playerId === 2 ? raw.playerId : undefined,
        instanceId: typeof raw.instanceId === 'string' ? raw.instanceId : undefined,
        shopInteractionId: typeof raw.shopInteractionId === 'string' ? raw.shopInteractionId : undefined, revision: previous.revision + 1 }))
      setOpen(true)
    }
    window.addEventListener(PLAYER_UI_OPEN_EVENT, handleOpen)
    return () => window.removeEventListener(PLAYER_UI_OPEN_EVENT, handleOpen)
  }, [])
  useEffect(() => {
    if (open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.repeat) return
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
      if (document.querySelector('[role="dialog"], [data-game-dialog], [data-battle-log-dialog], #arkamon-admin-panel')) return
      if (!ESCAPE_MENU_SCENES.has(useGameStore.getState().scenaCorrente.scena)) return
      event.preventDefault()
      openDefault()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])
  function openDefault(auxiliary?: PlayerUiAuxiliary) {
    setRequest(previous => ({ screen: 'partita', playerId: useGameStore.getState().giocatoreAttivo, auxiliary, revision: previous.revision + 1 }))
    setOpen(true)
  }
  return <>
    {createPortal(<SaveRecoveryNotice onOpenBackup={() => openDefault('backup')} />, document.body)}
    {!open && createPortal(<TeamRuleNotice />, document.body)}
    {fusionPending && createPortal(<Suspense fallback={null}><FusionNotice /></Suspense>, document.body)}
    {!fusionPending && interactionNoticePending && createPortal(<Suspense fallback={null}><InteractionNoticeDialog /></Suspense>, document.body)}
    <Suspense fallback={null}><GrassOpeningOverlay /></Suspense>
    {!launcherHidden && createPortal(<GameButton aria-haspopup="dialog" aria-expanded={open} onClick={() => openDefault()} data-player-tools-launcher className="player-tools-launcher fixed bottom-3 left-3 z-[950] text-sm">Partita</GameButton>, document.body)}
    {open ? <GameDialog title="La tua partita" className="player-ui-dialog" showCloseButton={false} onClose={() => setOpen(false)}>
      <TeamRuleNotice />
      <Suspense fallback={<p role="status">Caricamento…</p>}>
        <PlayerUi key={request.revision} initialScreen={request.screen} initialPlayerId={request.playerId} initialInstanceId={request.instanceId}
          initialAuxiliary={request.auxiliary} initialShopInteractionId={request.shopInteractionId} onClose={() => setOpen(false)} />
      </Suspense>
    </GameDialog> : null}
  </>
}
