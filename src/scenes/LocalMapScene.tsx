import { puoInteragire } from '@/engine/turnoOverworld'
import { GameButton } from '@/components/ui/GameButton'
import { isRouteLocation } from '@/data/routeLocation'
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type PointerEvent, type ReactNode } from 'react'
import { LocalMapBoard, type LocalMapPlayer } from '@/components/map/LocalMapBoard'
import { getLocalMap, type LocalMapDefinition } from '@/data/localMaps'
import { canAccessSecretLocation, canEnterHiddenLocation, getHiddenLocation, hiddenLocationFrom } from '@/data/secretLocation'
import { placeLabel } from '@/utils/placeLabel'
import { getAdjacentLocalMapNodes, getReachableLocalMapNodes, getLocalMapNode } from '@/engine/localMapMovement'
import { applyLocalRoadBlocks, localBlockFor, localRoadBlocks, mainRoadBlock } from '@/engine/roadBlocks'
import { roadBlockContextFor } from '@/interactions/roadBlockRuntime'
import { MAIN_MAP_BLOCK_ID } from '@/interactions/types'
import { localMoveRange } from '@/shop/catalog'
import { useGameStore } from '@/store/gameStore'
import { useSceneInputBlocked } from '@/components/transitions/SceneNavigationContext'
import { makeDialogBackgroundInert } from '@/components/battle/modalFocus'
import { useInteractionStore } from '@/interactions/interactionStore'
import { InteractionPopup } from '@/interactions/InteractionPopup'
import { TurnSummary } from '@/journal/TurnSummary'
import { useAdminStore } from '@/store/adminStore'
import './localMapScene.css'
import { CreaturePortrait, HealthBar, KitIcon } from '@/player-ui/kit'
import { assetUrl } from '@/utils/assetUrl'
import { openPlayerUi } from '@/player-ui/navigation'
import { useHideGlobalLauncher } from '@/settings/launcherVisibility'
import './referenceLocalMap.css'
import './stageLocalMap.css'
import { LOCAL_NODE_KIND_LABELS, nodeKinds, type LocalNodeKind } from '@/components/map/localNodeKinds'
import { GameArt, hasGameArt } from '@/ui-system/GameArt'
import { ALLENATORI } from '@/data'
import { OPENING_HOME_NODES, OPENING_LABORATORY_NODE, OPENING_TOWN_ID, isOpeningLaboratoryReady, isOpeningPhase } from '@/data/openingTown'
import { builtInExits } from '@/data/localMapExits'
import { compassDirection, pointNames as buildPointNames } from '@/components/map/pointNames'
import { CONSUMED_LABELS, consumedPoints } from '@/components/map/consumedPoints'
import { mapPointOverrides, usePointNameStore } from '@/interactions/pointNameStore'
import { interactionPublicTitle, interactionTrigger, interactionVisibleTo } from '@/interactions/types'
import { freeDuelUnavailable, interactionRequirementMessage, isInteractionComplete } from '@/interactions/runtime'
import { figureUrl, interactionPortrait, portraitUrl } from '@/data/npcPortraits'
import { entryNodeFor, localExitDestination, resolveLocalExit, type ExitsOf } from '@/interactions/localExit'
import { campaignActivityBlock, canManagePlayerTeam } from '@/store/game/commandPolicy'
import { useLocalMapView, usePanelCollapse } from '@/settings/localMapView'
import { MinimizeButton, PanelIcon } from '@/components/map/PanelCollapse'
import { undoableMove } from '@/store/game/moveUndo'

const gymLeaders = new Set(ALLENATORI.filter(trainer => trainer.tipo === 'Capopalestra').map(trainer => trainer.id))
const isGymLeader = (trainerId: number) => gymLeaders.has(trainerId)
const SQUAD_DRAG_TYPE = 'application/x-arkamon-squad-member'
/** Uscite di una mappa con le modifiche della regia (letto al momento del clic). */
const exitsOf: ExitsOf = (target) => mapPointOverrides(usePointNameStore.getState(), target.id, builtInExits(target)).exits

/** Testo della scheda del punto quando l'interazione non ha una battuta propria. */
const KIND_LINES: Record<LocalNodeKind, string> = {
  gym: 'La palestra ti aspetta.', trainer: 'Un allenatore cerca una sfida.', grass: 'Un incontro ti attende.',
  encounter: 'Qualcosa si muove qui vicino.', heal: 'Un posto dove far riposare la squadra.', shop: 'L’Arkastore è aperto.',
  dialogue: 'Qualcuno ha qualcosa da dirti.',
}

/** Ritratto del giocatore (lotto 1), con l'avatar come riserva. */
function PlayerFace({ playerId }: { playerId: 1 | 2 }) {
  const id = `portrait-player-${playerId}`
  return hasGameArt(id) ? <GameArt id={id} className="ref-local-face" /> : <img className="ref-local-face" src={assetUrl(`/ui/player${playerId}_avatar.png`)} alt="" />
}

function ActivityDialog({ open, onClose, children, title = 'Attività del luogo', kicker, note = 'Un’interazione conclude il turno.' }: { open: boolean; onClose: () => void; children: ReactNode; title?: string; kicker?: string; note?: string }) {
  const dialog = useRef<HTMLDivElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open || !dialog.current) return
    const element = dialog.current
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const release = makeDialogBackgroundInert(element)
    close.current?.focus()
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); return }
      if (event.key !== 'Tab') return
      const controls = Array.from(element.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]')).filter((control) => control.getClientRects().length)
      const first = controls[0], last = controls[controls.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    element.addEventListener('keydown', keyboard)
    return () => { element.removeEventListener('keydown', keyboard); release(); before?.focus() }
  }, [open, onClose])
  // 29 novembre 2026: finestra centrata sopra la mappa, non più una pagina piena.
  return <div ref={dialog} hidden={!open} role="dialog" aria-modal="true" aria-label={kicker ?? title} className="local-map-activities">
    <div className="local-map-activities-card">
      <header>{kicker && <span className="local-map-activities-kicker">{kicker}</span>}<h2>{title}</h2><p>{note}</p>
        <GameButton ref={close} className="local-map-activities-close" aria-label="Chiudi attività" onClick={onClose}>Chiudi</GameButton></header>
      <div className="local-map-activities-content">{children}</div>
    </div>
  </div>
}

const OPENING_EXIT_HINT = 'Prima andate entrambi al laboratorio del Professore.'

/** Battute dell'apertura a Pordenone, finché la regia non configura interazioni sui punti. */
function openingNote(nodeId: string, actor: 1 | 2): string | null {
  if (nodeId === OPENING_LABORATORY_NODE) return 'Laboratorio del Professore: si entra quando siete arrivati entrambi.'
  if (nodeId === OPENING_HOME_NODES[actor]) return 'Casa tua. Il Professore vi aspetta al laboratorio.'
  return null
}

/** Le azioni sono condivise con la mappa principale; cambiare vista non spende un'azione. */

/** Icone dipinte degli stati alterati per il pannello squadra. */
const STATUS_ART: Record<string, string> = { Paralizzato: 'status-paralysis', Confuso: 'status-confusion', Addormentato: 'status-sleep', Avvelenato: 'status-poison' }

export function LocalMapScene({ map, activities }: { map: LocalMapDefinition; activities: ReactNode }) {
  const actor = useGameStore((s) => s.giocatoreAttivo)
  const turn = useGameStore((s) => s.turnoOverworld)
  const world1 = useGameStore((s) => s.posizione1)
  const world2 = useGameStore((s) => s.posizione2)
  const positions1 = useGameStore((s) => s.posizioniLocali1)
  const positions2 = useGameStore((s) => s.posizioniLocali2)
  const player1 = useGameStore((s) => s.giocatore1)
  const player2 = useGameStore((s) => s.giocatore2)
  const battle = useGameStore((s) => s.battaglia)
  const allDefinitions = useInteractionStore((s) => s.interactions)
  // 5 dicembre 2026: le interazioni riservate all'altro giocatore (passante snob di Milano) non compaiono.
  const definitions = useMemo(() => allDefinitions.filter((entry) => interactionVisibleTo(entry, actor)), [allDefinitions, actor])
  const roadBlocks = useInteractionStore((s) => s.roadBlocks)
  const progress = useGameStore((s) => s.interactionProgress)
  const league = useGameStore((s) => s.league)
  const initialize = useGameStore((s) => s.inizializzaPosizioneLocale)
  const move = useGameStore((s) => s.muoviAvatarMappaLocale)
  const pass = useGameStore((s) => s.passaTurnoMappaLocale)
  const navigate = useGameStore((s) => s.vaiAScena)
  const crossSecretPassage = useGameStore((s) => s.attraversaPassaggioSegreto)
  // Apertura a Pordenone: finché gli starter non sono scelti si resta in città, fino al laboratorio.
  const opening = useGameStore((s) => map.id === OPENING_TOWN_ID && isOpeningPhase(s))
  const blocked = useSceneInputBlocked()
  const [activitiesOpen, setActivitiesOpen] = useState(false)
  const closeActivities = useCallback(() => setActivitiesOpen(false), [])
  useEffect(() => {
    const openGmActivities = () => { if (useAdminStore.getState().enabled && !blocked) setActivitiesOpen(true) }
    window.addEventListener('arkamon:gm-activities', openGmActivities)
    return () => window.removeEventListener('arkamon:gm-activities', openGmActivities)
  }, [blocked])
  const [selected, setSelected] = useState<string | null>(null)
  // Fase U4: la camera segue la pedina; «Mappa intera» mostra tutto il luogo.
  const stage = true
  // La scheda mostra il proprio comando «Partita»: il pulsante globale si nasconde finché la scena è montata.
  useHideGlobalLauncher(stage)
  const [overview, setOverview] = useState(false)
  // Pannello della squadra ridotto a icona (4 dicembre 2026), ricordato su questo schermo.
  const squadCollapsed = useLocalMapView((s) => s.squadCollapsed)
  const setSquadCollapsed = useLocalMapView((s) => s.setSquadCollapsed)
  const mayManageSquad = useGameStore((s) => canManagePlayerTeam(s, actor))
  const [squadDropTarget, setSquadDropTarget] = useState<string | null>(null)
  const [squadMessage, setSquadMessage] = useState('')
  const squadTouch = useRef<{ pointerId: number; x: number; y: number; dragging: boolean } | null>(null)
  const suppressSquadClick = useRef(false)
  // 5 dicembre 2026: anche cartiglio, fascia del turno, giocatori e scheda del pallino si riducono a icona.
  const [placeCollapsed, setPlaceCollapsed] = usePanelCollapse('local-place')
  const [turnCollapsed, setTurnCollapsed] = usePanelCollapse('local-turn')
  const [playersCollapsed, setPlayersCollapsed] = usePanelCollapse('local-players')
  const [cardCollapsed, setCardCollapsed] = usePanelCollapse('local-card')
  const undoMove = useGameStore((s) => s.annullaUltimoMovimento)
  const canUndo = useGameStore((s) => { const entry = undoableMove(s); return !!entry && entry.playerId === s.giocatoreAttivo })
  const [interactionOpen, setInteractionOpen] = useState(false)
  const closeInteraction = useCallback(() => setInteractionOpen(false), [])
  // Sfida libera 1 contro 1 (1° dicembre 2026): solo con l'altro giocatore sullo stesso pallino.
  const [duelOpen, setDuelOpen] = useState(false)
  const [duelMessage, setDuelMessage] = useState<string | null>(null)
  const closeDuel = useCallback(() => { setDuelOpen(false); setDuelMessage(null) }, [])
  const samePlace = (world: typeof world1) => world.mappaId === 'mappa-principale' && world.luogo === map.id
  const allowedPlayer = (world: typeof world1, player: typeof player1) => samePlace(world)
    && (!getHiddenLocation(map.id) || canAccessSecretLocation(player, world, map.id))

  useEffect(() => {
    const entry = (id: 1 | 2) => entryNodeFor(useGameStore.getState(), id, map.id, useInteractionStore.getState().roadBlocks)
    if (allowedPlayer(world1, player1)) initialize(1, map.id, entry(1)?.[0])
    if (allowedPlayer(world2, player2)) initialize(2, map.id, entry(2)?.[0])
    setSelected(null)
    setActivitiesOpen(false)
    setInteractionOpen(false)
    setDuelOpen(false)
    setSquadDropTarget(null)
    setSquadMessage('')
    squadTouch.current = null
    suppressSquadClick.current = false
  }, [map.id, world1.luogo, world1.mappaId, world2.luogo, world2.mappaId, initialize, actor])

  const players: LocalMapPlayer[] = []
  if (allowedPlayer(world1, player1)) players.push({ id: 1, name: player1.nome, nodeId: getLocalMapNode(map, positions1[map.id]).id })
  if (allowedPlayer(world2, player2)) players.push({ id: 2, name: player2.nome, nodeId: getLocalMapNode(map, positions2[map.id]).id })
  const current = players.find((p) => p.id === actor)
  const remaining = turn.giocatoreAttivo === actor ? turn.azioniRimaste : 0
  const canMove = !!current && remaining > 0 && !blocked && !battle
  const moveRange = localMoveRange((actor === 1 ? player1 : player2).inventario, map.id)
  // Strade bloccate per il giocatore di turno (24 novembre 2026).
  const blockContext = roadBlockContextFor({ giocatore1: player1, giocatore2: player2, interactionProgress: progress, league }, actor)
  const closedHere = localRoadBlocks(roadBlocks, blockContext, map.id)
  const walkable = applyLocalRoadBlocks(map, closedHere, current?.nodeId)
  const closures = {
    roads: closedHere.active.flatMap((block) => block.roads.map(([from, to]) => ({ from, to, title: block.title }))),
    nodes: Object.fromEntries(closedHere.active.flatMap((block) => block.nodes.map((id) => [id, block.title]))),
  }
  const adjacent = current ? getReachableLocalMapNodes(walkable, current.nodeId, moveRange) : []
  const nearbyClosures = current ? [...new Set(getAdjacentLocalMapNodes(map, current.nodeId)
    .map((id) => localBlockFor(closedHere, current.nodeId, id)).filter((block) => !!block))] : []
  const currentNode = current ? getLocalMapNode(map, current.nodeId) : null
  const pointInteractions = definitions.filter((entry) => entry.enabled && entry.mapId === map.id && entry.nodeId === currentNode?.id)
  const interactionKinds = nodeKinds(definitions.filter((entry) => entry.enabled && entry.mapId === map.id), isGymLeader)
  // Nomi visibili dei pallini (29 novembre 2026): i numeri «Punto N» restano interni.
  const pointOverrides = usePointNameStore((s) => s.names)
  const exitOverrides = usePointNameStore((s) => s.exits)
  const pointSettings = mapPointOverrides({ names: pointOverrides, exits: exitOverrides }, map.id, builtInExits(map))
  const exits = Object.fromEntries(Object.entries(pointSettings.exits).map(([id, destination]) => [id, localExitDestination(map.id, destination, blockContext.routeFiveLocked)]))
  const interactionTitles: Record<string, string> = {}
  for (const entry of definitions) {
    if (entry.enabled && entry.mapId === map.id && interactionTrigger(entry) === 'interact' && !interactionTitles[entry.nodeId]) interactionTitles[entry.nodeId] = interactionPublicTitle(entry.title)
  }
  const special: Record<string, string> = map.id === OPENING_TOWN_ID ? {
    [OPENING_HOME_NODES[1]]: `Casa di ${player1.nome || 'Giocatore 1'}`,
    [OPENING_HOME_NODES[2]]: `Casa di ${player2.nome || 'Giocatore 2'}`,
    [OPENING_LABORATORY_NODE]: 'Laboratorio del Professore',
  } : {}
  const names = buildPointNames({ map, overrides: pointSettings.names, interactionTitles, exits, special, kinds: interactionKinds })
  const consumed = consumedPoints(definitions, map.id, actor === 1 ? player1 : player2, progress, actor, actor === 1 ? player2 : player1)
  // Pupazzetti degli NPC (5 dicembre 2026): al posto della pietra compare il personaggio di un'interazione col
  // ritratto. Prima quella che il giocatore di turno può già incontrare (o ha già incontrato); dal 6 dicembre
  // (richiesta dell'utente: Giovi e Luca del Team Towers non avevano il pupazzetto) anche le altre, con i requisiti
  // ancora da soddisfare: il personaggio c'è, il riquadro dice che cosa manca.
  const figures: Record<string, { src: string; name: string; portrait: string }> = {}
  const requirementState = { giocatore1: player1, giocatore2: player2, interactionProgress: progress,
    posizione1: world1, posizione2: world2, posizioniLocali1: positions1, posizioniLocali2: positions2 }
  for (const metOnly of [true, false]) {
    for (const entry of definitions) {
      if (!entry.enabled || entry.mapId !== map.id || figures[entry.nodeId] || interactionTrigger(entry) !== 'interact') continue
      const portrait = interactionPortrait(entry)
      if (!portrait) continue
      const met = isInteractionComplete(progress, entry, actor)
        || !interactionRequirementMessage(requirementState, entry, actor)
      if (met || !metOnly) figures[entry.nodeId] = { src: figureUrl(portrait), portrait: portraitUrl(portrait), name: interactionPublicTitle(entry.title) }
    }
  }
  const currentFigure = currentNode ? figures[currentNode.id] : undefined
  const nodeLabel = (id: string) => names[id] ?? getLocalMapNode(map, id).label ?? id
  const placeName = placeLabel(map.id)
  const currentKind = currentNode ? interactionKinds[currentNode.id] : undefined
  const player = actor === 1 ? player1 : player2
  const actorWorld = actor === 1 ? world1 : world2
  const hiddenHere = getHiddenLocation(map.id)
  const secret = !!hiddenHere
  const secretAccess = canAccessSecretLocation(player, actorWorld, map.id)
  const hiddenFromHere = hiddenLocationFrom(map.id)
  const secretPassageVisible = !!hiddenFromHere && !!current && canEnterHiddenLocation(player, hiddenFromHere.id)
  // Porta di un luogo nascosto chiusa da una strada bloccata (ad esempio fino alla vittoria della Lega).
  const passageBlock = hiddenFromHere ? mainRoadBlock(roadBlocks, blockContext, map.id, hiddenFromHere.id, MAIN_MAP_BLOCK_ID) : undefined
  const moveTo = (id: string) => {
    if (!canMove) return false
    let moved = false
    useGameStore.getState().eseguiTransazione(read => {
      moved = move(actor, map.id, id)
      // Il secondo giocatore che arriva al Punto 5 apre il laboratorio per entrambi.
      if (moved && opening && isOpeningLaboratoryReady(read())) read().entraNelLaboratorioIniziale()
    })
    if (moved) setSelected(null)
    return moved
  }
  const passTurn = () => {
    if (blocked) return
    useGameStore.getState().eseguiTransazione(read => {
      if (!pass()) return
      const state = read()
      const world = state.giocatoreAttivo === 1 ? state.posizione1 : state.posizione2
      const target = world.mappaId === 'mappa-principale' ? getLocalMap(world.luogo ?? '') : undefined
      if (target && state.apriMappaLocale(state.giocatoreAttivo, target.id, entryNodeFor(state, state.giocatoreAttivo, target.id, roadBlocks))) {
        navigate(isRouteLocation(target.id) ? 'percorso' : 'citta', { luogo: target.id })
      } else navigate('mappa-principale')
    })
  }

  if (secret && !secretAccess) return <section className="local-map-scene" aria-label="Luogo non disponibile">
    <p>Questo luogo non è disponibile per il giocatore attivo.</p>
    <GameButton onClick={() => navigate('mappa-principale')}>Mappa principale</GameButton>
  </section>

  const passage = (secretPassageVisible || secret) && <GameButton className="ref-local-passage" title={!hiddenHere && passageBlock ? passageBlock.message : undefined}
    disabled={!canMove || activitiesOpen || interactionOpen || (!hiddenHere && !!passageBlock)} onClick={() => { if (!blocked) crossSecretPassage(actor) }}>
    {hiddenHere ? `Torna a ${placeLabel(hiddenHere.origin)} · 1 movimento` : passageBlock ? passageBlock.title : `Verso ${placeLabel(hiddenFromHere?.id ?? '')} · 1 movimento`}
  </GameButton>
  // Uscite percorribili (4 dicembre 2026): dal pallino d'uscita si va nel luogo scritto, con un movimento.
  const exitHere = currentNode ? exits[currentNode.id] : undefined
  const exitCheck = exitHere && canMove && !opening
    ? resolveLocalExit(useGameStore.getState(), actor, exitsOf, roadBlocks, definitions) : undefined
  const leave = () => {
    const state = useGameStore.getState()
    if (blocked || campaignActivityBlock(state)) return
    const result = resolveLocalExit(state, actor, exitsOf, roadBlocks, definitions)
    if (!result.ok || !result.patch || !result.destination) return
    const destination = result.destination
    state.eseguiTransazione((read) => {
      if (!read().aggiornaStato(result.notices?.length ? { ...result.patch, avvisoInterazione: [...(read().avvisoInterazione ?? []), ...result.notices] } : result.patch!)) return
      // Un evento all'arrivo non si annulla.
      if (!result.notices?.length) read().registraMovimento(state, actor)
      if (getLocalMap(destination)) navigate(isRouteLocation(destination) ? 'percorso' : 'citta', { luogo: destination })
      else navigate('mappa-principale')
    })
  }
  const exit = exitHere && <GameButton data-local-exit={exitHere} tone={stage ? 'primary' : undefined} title={exitCheck && !exitCheck.ok ? exitCheck.message : undefined}
    disabled={!exitCheck?.ok || activitiesOpen || interactionOpen} onClick={leave}>
    Verso {placeLabel(exitHere)} · 1 movimento</GameButton>
  const exitNote = exitCheck && !exitCheck.ok && <span className="local-map-closure-note" data-local-exit-note>{exitCheck.message}</span>
  // Annulla l'ultimo movimento (5 dicembre 2026): solo quando è possibile, nello stesso turno.
  const undo = canUndo && <GameButton data-undo-move disabled={blocked} onClick={() => {
    if (!undoMove()) return
    setSelected(null)
  }}>↶ Annulla movimento</GameButton>
  const budget = <span className="local-map-budget" role="status">{remaining} {remaining === 1 ? 'azione' : 'azioni'}</span>
  const pointInfo = <div className="local-map-point-info" role="status">
    {/* Niente spoiler (5 dicembre 2026): la scheda dice chi o che cosa c'è, non la battuta né il premio; il resto si scopre interagendo. */}
    {currentNode ? <>{currentFigure && <img className="local-map-point-portrait" src={currentFigure.portrait} alt="" aria-hidden="true" draggable={false} />}<strong>{nodeLabel(selected ?? currentNode.id)}</strong><span>{pointInteractions.length
      ? (currentKind && (currentKind !== 'dialogue' || currentFigure) ? KIND_LINES[currentKind] : 'C’è qualcosa da scoprire.')
      : opening && openingNote(currentNode.id, actor) ? openingNote(currentNode.id, actor)
        : exitHere ? `Da qui la strada porta a ${placeLabel(exitHere)}.` : 'Qui non c’è nulla da fare.'}</span>
      {consumed[currentNode.id] && <span className="local-map-point-consumed" data-consumed={consumed[currentNode.id]}>{CONSUMED_LABELS[consumed[currentNode.id]]}</span>}
      {nearbyClosures.map((block) => <span key={block.id} className="local-map-closure-note" data-road-block={block.id}><strong>{block.title}</strong> {block.message}</span>)}</> : <span>Questo giocatore si trova in un altro luogo.</span>}
  </div>
  const neighbours = <nav aria-label="Punti raggiungibili" className="local-map-neighbours">
    {adjacent.map((id) => {
      const direction = currentNode ? compassDirection(currentNode, getLocalMapNode(map, id)) : null
      return <GameButton key={id} data-node-id={id} disabled={!canMove} aria-label={`Vai a ${nodeLabel(id)}${direction ? `, ${direction.word}` : ''} · 1 azione`} onClick={() => moveTo(id)}>
        {direction && <span className="local-map-neighbour-arrow" aria-hidden="true">{direction.arrow}</span>}{nodeLabel(id)} · 1 azione</GameButton>
    })}
  </nav>
  const rival = players.find((p) => p.id !== actor)
  const rivalPlayer = actor === 1 ? player2 : player1
  const canDuel = !!current && !!rival && rival.nodeId === current.nodeId && puoInteragire(turn, actor) && !blocked && !battle
    && !freeDuelUnavailable(progress, map.id, allDefinitions)
  const startDuel = () => {
    const result = useGameStore.getState().sfidaGiocatore(actor)
    if (result.ok) closeDuel()
    else setDuelMessage(result.message)
  }
  const duel = canDuel && <GameButton data-free-duel onClick={() => { setDuelMessage(null); setDuelOpen(true) }}>Sfida {rivalPlayer.nome || `Giocatore ${rivalPlayer.id}`}</GameButton>
  const interact = pointInteractions.length > 0 && <GameButton tone={stage ? 'primary' : undefined} disabled={blocked} onClick={() => setInteractionOpen(true)}>Interagisci sul punto</GameButton>
  // Audit fase 2: sei posti fissi (come la fila della squadra nel Deposito), ritratto grande, KO e status visibili.
  const canReorderSquad = !!current && mayManageSquad && !blocked && player.squadra.length > 1
  const swapSquadMembers = (sourceId: string, targetId: string) => {
    if (!canReorderSquad) return
    const state = useGameStore.getState()
    const liveSquad = (actor === 1 ? state.giocatore1 : state.giocatore2).squadra
    const source = liveSquad.findIndex((pokemon) => pokemon.istanzaId === sourceId)
    const target = liveSquad.findIndex((pokemon) => pokemon.istanzaId === targetId)
    if (source < 0 || target < 0 || source === target) return
    const result = state.scambiaSlot(actor, { tipo: 'squadra', indice: source }, { tipo: 'squadra', indice: target })
    setSquadMessage(result.ok ? 'Ordine della squadra aggiornato.' : result.message)
  }
  const dropSquadMember = (event: DragEvent<HTMLButtonElement>, targetId: string) => {
    setSquadDropTarget(null)
    if (!event.dataTransfer.types.includes(SQUAD_DRAG_TYPE)) return
    event.preventDefault()
    swapSquadMembers(event.dataTransfer.getData(SQUAD_DRAG_TYPE), targetId)
  }
  const touchTarget = (event: PointerEvent<HTMLSpanElement>) => {
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-squad-member]')
    return target && event.currentTarget.closest('.ref-local-squad')?.contains(target) ? target.dataset.squadMember : undefined
  }
  const lead = player.squadra.find((pokemon) => pokemon.hp > 0) ?? player.squadra[0]
  const squad = squadCollapsed ? <button type="button" className="ref-local-squad-icon" aria-expanded="false" aria-label={`Mostra la squadra di ${player.nome}`}
    onClick={() => setSquadCollapsed(false)}>
    {lead && <CreaturePortrait pokemon={lead} />}<strong>Squadra</strong><span>{player.squadra.filter((pokemon) => pokemon.hp > 0).length}/{player.squadra.length}</span>
  </button> : <div className="ref-local-squad" aria-label={`Squadra di ${player.nome}`} data-squad-slots="6">
    <button type="button" className="ref-local-squad-minimize arka-panel-minimize" data-edge="top" aria-expanded="true" aria-label="Riduci a icona la squadra" title="Riduci a icona"
      onClick={() => setSquadCollapsed(true)}><svg viewBox="0 0 12 8" aria-hidden="true" focusable="false"><path d="M1.5 6.5 6 2l4.5 4.5" /></svg></button>
    {player.squadra.map((pokemon) => <button type="button" key={pokemon.istanzaId} data-ko={pokemon.hp <= 0 || undefined}
      data-squad-member={pokemon.istanzaId} data-drop-target={squadDropTarget === pokemon.istanzaId || undefined}
      onPointerDown={() => { suppressSquadClick.current = false }}
      onClick={(event) => {
        const fromDrag = suppressSquadClick.current && event.detail > 0
        suppressSquadClick.current = false
        if (!fromDrag) openPlayerUi('squadra', { playerId: actor, instanceId: pokemon.istanzaId })
      }}
      onDragOver={(event) => {
        if (!canReorderSquad || !event.dataTransfer.types.includes(SQUAD_DRAG_TYPE)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
        setSquadDropTarget(pokemon.istanzaId)
      }}
      onDragLeave={(event) => { if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setSquadDropTarget(null) }}
      onDrop={(event) => dropSquadMember(event, pokemon.istanzaId)}
      aria-label={`Apri squadra: ${pokemon.nome}${pokemon.hp <= 0 ? ', KO' : ''}${pokemon.stato ? `, ${pokemon.stato.tipo}` : ''}`}>
      <span className="ref-local-squad-portrait" draggable={canReorderSquad} title={canReorderSquad ? 'Trascina per riordinare la squadra' : undefined}
        onPointerDown={(event) => {
          if (!canReorderSquad || event.pointerType !== 'touch' || !event.isPrimary) return
          squadTouch.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, dragging: false }
          event.currentTarget.setPointerCapture(event.pointerId)
        }} onPointerMove={(event) => {
          const touch = squadTouch.current
          if (!touch || touch.pointerId !== event.pointerId) return
          if (!touch.dragging && Math.hypot(event.clientX - touch.x, event.clientY - touch.y) < 8) return
          touch.dragging = true
          setSquadDropTarget(touchTarget(event) ?? null)
        }} onPointerUp={(event) => {
          const touch = squadTouch.current
          if (touch?.pointerId !== event.pointerId) return
          squadTouch.current = null
          setSquadDropTarget(null)
          if (!touch.dragging) return
          suppressSquadClick.current = true
          const target = touchTarget(event)
          if (target) swapSquadMembers(pokemon.istanzaId, target)
        }} onPointerCancel={(event) => {
          if (squadTouch.current?.pointerId !== event.pointerId) return
          squadTouch.current = null
          setSquadDropTarget(null)
        }}
        onDragStart={(event) => {
          if (!canReorderSquad) { event.preventDefault(); return }
          setSquadMessage('')
          event.dataTransfer.effectAllowed = 'move'
          event.dataTransfer.setData(SQUAD_DRAG_TYPE, pokemon.istanzaId)
        }} onDragEnd={() => setSquadDropTarget(null)}>
        <CreaturePortrait pokemon={pokemon} />
      </span>
      {pokemon.stato && STATUS_ART[pokemon.stato.tipo] && <span className="ref-local-squad-status" title={pokemon.stato.tipo}><GameArt id={STATUS_ART[pokemon.stato.tipo]} /></span>}
      <strong>{pokemon.nome}</strong><span>Lv. {pokemon.livello}</span><HealthBar pokemon={pokemon} />
    </button>)}
    {Array.from({ length: Math.max(0, 6 - player.squadra.length) }, (_, index) => <span key={`empty-${index}`} className="ref-local-squad-empty" aria-hidden="true" />)}
    <span className="sr-only" role="status">{squadMessage}</span>
  </div>
  const menu = <button type="button" className="ref-local-menu" aria-label="Partita" onClick={()=>openPlayerUi('partita',{playerId:actor})}><KitIcon id="icon-home"/>Partita</button>

  return <section className={`local-map-scene${stage ? ' local-map-scene--stage' : ''}`} data-reference-ui="aurora" aria-label={`Esplorazione ${placeName}`}>
    {stage ? <header className="local-map-toolbar">
      {placeCollapsed ? <PanelIcon label={placeName} onClick={() => setPlaceCollapsed(false)}>
        {hasGameArt('menu-map') ? <GameArt id="menu-map" /> : <KitIcon id="icon-map" />}<strong>{placeName}</strong>
      </PanelIcon> : <div className="ref-local-place arka-panel-collapsible">
        <MinimizeButton label="luogo e obiettivo" onClick={() => setPlaceCollapsed(true)} />
        <span className="ref-local-place-emblem" aria-hidden="true">{hasGameArt('menu-map') ? <GameArt id="menu-map" /> : <KitIcon id="icon-map" />}</span>
        <div className="local-map-heading"><h1>{placeName}</h1><span>{isRouteLocation(map.id) ? 'Percorso' : 'Città'} · G{actor} · {player.nome}</span></div>
        <TurnSummary compact />
      </div>}
      <GameButton className="ref-local-back" disabled={blocked || opening} title={opening ? OPENING_EXIT_HINT : undefined} onClick={() => navigate('mappa-principale')}>{secret ? '← Passaggio di ritorno' : '← Mappa principale'}</GameButton>
      {turnCollapsed ? <PanelIcon className="ref-local-turn-icon" label="turno" onClick={() => setTurnCollapsed(false)}>
        <PlayerFace playerId={actor} /><strong>{player.nome || `Giocatore ${actor}`}</strong><small>{remaining} {remaining === 1 ? 'azione' : 'azioni'}</small>
      </PanelIcon> : <div className="ref-local-turn arka-panel-collapsible">
        <MinimizeButton label="turno" onClick={() => setTurnCollapsed(true)} />
        <PlayerFace playerId={actor} />
        <p className="ref-local-turn-title" data-long-name={(player.nome ?? '').length > 14 || undefined}><span className="ref-local-turn-kicker">Turno di </span><strong title={player.nome || `Giocatore ${actor}`}>{player.nome || `Giocatore ${actor}`}</strong></p>
        {budget}
      </div>}
      {playersCollapsed ? <PanelIcon className="ref-local-players-icon" label="giocatori" onClick={() => setPlayersCollapsed(false)}>
        {[player1, player2].map((owner) => <PlayerFace key={owner.id} playerId={owner.id} />)}
      </PanelIcon> : <div className="ref-local-players arka-panel-collapsible" aria-label="Giocatori">
        <MinimizeButton label="giocatori" onClick={() => setPlayersCollapsed(true)} />
        {[player1,player2].map(owner=><span key={owner.id} data-active={owner.id===actor}><PlayerFace playerId={owner.id} /><span>{owner.nome || `Giocatore ${owner.id}`} · G{owner.id}<small>{owner.id===actor?'Turno attuale':'In attesa'}</small></span></span>)}</div>}
      {passage}
      <div className="ref-local-turn-buttons">
        {undo}
        <GameButton tone="primary" disabled={blocked} onClick={passTurn}>Passa turno</GameButton>
      </div>
    </header> : <header className="local-map-toolbar">
      <GameButton disabled={blocked || opening} title={opening ? OPENING_EXIT_HINT : undefined} onClick={() => navigate('mappa-principale')}>{secret ? '← Passaggio di ritorno' : '← Mappa principale'}</GameButton>
      <div className="local-map-heading"><h1>{placeName}</h1><span>G{actor} · {player.nome}</span></div>
      {budget}
      {passage}
      {undo}
      <GameButton tone="primary" disabled={blocked} onClick={passTurn}>Passa turno</GameButton>
    </header>}
    <div className="local-map-play-area">
      <LocalMapBoard map={map} walkableMap={walkable} closures={closures} players={players} activePlayerId={actor} remainingActions={remaining} canMove={canMove} stage={stage} overview={overview}
        inputBlocked={blocked || activitiesOpen || interactionOpen} interactionKinds={interactionKinds} moveRange={moveRange} onMove={moveTo}
        pointNames={names} consumed={consumed} exits={exits} figures={figures} onSelectNode={(id) => {
          setSelected(id)
          if (definitions.some((entry) => entry.enabled && entry.mapId === map.id && entry.nodeId === id)) setInteractionOpen(true)
        }} />
    </div>
    {stage ? <footer className="local-map-footer">
      {squad}
      {/* 4 dicembre 2026: sotto il riquadro delle interazioni la scheda ripeterebbe la stessa interazione: si nasconde. */}
      {cardCollapsed ? <div className="ref-local-card-collapsed" data-covered={interactionOpen || undefined}>
        <PanelIcon label="scheda del punto" onClick={() => setCardCollapsed(false)}>
          {currentKind && hasGameArt(`node-${currentKind}`) ? <GameArt id={`node-${currentKind}`} /> : <KitIcon id="icon-map" />}<strong>{currentNode ? names[currentNode.id] ?? 'Punto' : 'Punto'}</strong>
        </PanelIcon>
        {menu}
      </div> : <div className="ref-local-card arka-panel-collapsible" data-kind={currentKind} data-covered={interactionOpen || undefined}>
        <MinimizeButton label="scheda del punto" edge="top" onClick={() => setCardCollapsed(true)} />
        <div className="ref-local-card-head">
          <span className="ref-local-card-medal" aria-hidden="true">{currentKind && hasGameArt(`node-${currentKind}`) ? <GameArt id={`node-${currentKind}`} /> : hasGameArt('menu-map') ? <GameArt id="menu-map" className="ref-local-card-place" /> : <KitIcon id="icon-map" />}</span>
          {pointInfo}
          {currentKind && <span className="sr-only">Tipo del punto: {LOCAL_NODE_KIND_LABELS[currentKind]}</span>}
        </div>
        {interact}
        {exit}
        {exitNote}
        {duel}
        {neighbours}
        <div className="ref-local-card-tools">
          <GameButton aria-pressed={overview} onClick={() => setOverview((value) => !value)}>{overview ? 'Segui la pedina' : 'Mappa intera'}</GameButton>
          {menu}
        </div>
      </div>}
      <p className="sr-only">{remaining > 0 ? 'Due movimenti, oppure un movimento e un’interazione.' : 'Turno concluso. Passa il controllo all’altro giocatore.'}</p>
    </footer> : <footer className="local-map-footer">
      {pointInfo}
      {neighbours}
      {interact}
      {exit}
      {exitNote}
      {duel}
      <p>{remaining > 0 ? 'Due movimenti, oppure un movimento e un’interazione.' : 'Turno concluso. Passa il controllo all’altro giocatore.'}</p>
      <TurnSummary />
    </footer>}
    <ActivityDialog open={activitiesOpen} onClose={closeActivities} title="Scorciatoie del Game Master">{activities}</ActivityDialog>
    {/* 4 dicembre 2026: riquadro sopra la mappa con il ritratto dell'NPC, non più una finestra a parte. */}
    {currentNode && <InteractionPopup open={interactionOpen} onClose={closeInteraction} mapId={map.id} nodeId={currentNode.id}
      placeName={placeName} inputBlocked={blocked} onShopOpened={closeInteraction} />}
    <ActivityDialog open={duelOpen} onClose={closeDuel} kicker="Sfida fra i giocatori" title={`${player.nome || `Giocatore ${actor}`} contro ${rivalPlayer.nome || `Giocatore ${rivalPlayer.id}`}`}>
      <div className="local-map-duel" role="group" aria-label="Sfida 1 contro 1">
        <p>Le due squadre si affrontano qui, una mossa per lato: chi è sfidato sceglie le proprie mosse quando gli passi il controllo. Nessuna moneta, nessuna EXP: a fine battaglia entrambe le squadre tornano come prima. La sfida usa l’interazione del turno.</p>
        {duelMessage && <p role="alert">{duelMessage}</p>}
        <GameButton tone="primary" disabled={!canDuel} onClick={startDuel}>Inizia la sfida</GameButton>
      </div>
    </ActivityDialog>
  </section>
}
