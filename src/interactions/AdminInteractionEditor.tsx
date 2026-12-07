import { isShopItemId, SHOP_ITEMS, type ShopItemId } from '@/shop/catalog'
import { getHiddenLocation } from '@/data/secretLocation'
import { placeLabel } from '@/utils/placeLabel'
import { useState } from 'react'
import { ALLENATORI, INCONTRI, POKEMON_BASE, getAllenatoriInLuogo } from '@/data'
import { LOCAL_MAPS } from '@/data/localMaps'
import { assetUrl } from '@/utils/assetUrl'
import { useInteractionStore } from './interactionStore'
import { useInteractionRecoveryStatus } from './interactionRecovery'
import { ARRIVAL_ACTION_KINDS, emptyDuelRewards, emptyLoss, interactionTrigger, isAutomaticTrigger, newInteractionDefinition, type DuelRewards, type InteractionAction, type InteractionDefinition, type InteractionLoss, type InteractionResources, type InteractionTrigger } from './types'
import { contentPlaceOf } from '@/data/contentPlace'
import { MAIN_MAP_COORDS } from '@/data/mainMapCoords'
import { OPENING_TOWN_ID } from '@/data/openingTown'
import { exportTiledInteractions, importTiledInteractions } from './tiledAdapter'
import './interactions.css'
import { hasArkaStore } from '@/shop/catalog'
import { completionPrerequisiteOptions } from './schema'
import { AdminRoadBlockEditor } from './AdminRoadBlockEditor'
import { pointKey, usePointNameStore } from './pointNameStore'
import { builtInExits } from '@/data/localMapExits'
import { MAX_POINT_NAME_LENGTH } from '@/components/map/pointNames'

/** Nome visibile e uscita del pallino scelto (29 novembre 2026). */
function PointNameFields({ mapId, nodeId }: { mapId: string; nodeId: string }) {
  const map = LOCAL_MAPS[mapId]
  const key = pointKey(mapId, nodeId)
  const name = usePointNameStore((s) => s.names[key] ?? '')
  const exit = usePointNameStore((s) => s.exits[key])
  const setName = usePointNameStore((s) => s.setPointName)
  const setExit = usePointNameStore((s) => s.setPointExit)
  const builtIn = map ? builtInExits(map)[nodeId] : undefined
  const destinations = Object.keys(MAIN_MAP_COORDS).filter((id) => id !== mapId).sort((a, b) => placeLabel(a).localeCompare(placeLabel(b), 'it'))
  return <fieldset className="interaction-point-name" aria-label="Nome e uscita del pallino">
    <legend>Pallino sulla mappa del giocatore</legend>
    <label>Nome visibile<input maxLength={MAX_POINT_NAME_LENGTH} value={name} placeholder="Automatico: interazione, uscita o «Sentiero»"
      onChange={(e) => setName(mapId, nodeId, e.target.value)} /></label>
    <label>Uscita verso<select value={exit === undefined ? 'auto' : exit === '' ? 'none' : exit} onChange={(e) => {
      const value = e.target.value
      setExit(mapId, nodeId, value === 'auto' ? null : value === 'none' ? '' : value)
    }}>
      <option value="auto">{builtIn ? `Come nel gioco: ${placeLabel(builtIn)}` : 'Come nel gioco: nessuna uscita'}</option>
      <option value="none">Nessuna uscita</option>
      {destinations.map((id) => <option key={id} value={id}>{placeLabel(id)}</option>)}
    </select></label>
    <p className="interaction-note">Il giocatore vede il nome, mai il numero del pallino. Senza un nome scelto vale il titolo dell’interazione, poi l’uscita, poi «Sentiero» o «Strada». Nome e uscita restano in questo browser e non entrano nel pacchetto della campagna.</p>
  </fieldset>
}

const maps = Object.values(LOCAL_MAPS)
const createDraft = (mapId: string, nodeId: string) => newInteractionDefinition(mapId, nodeId, `interaction-${crypto.randomUUID()}`)
function download(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
/** Un tipo di oggetto per costo o premio: quello già scelto, altrimenti il Sacchettino Supremo. */
function sectionItem(items: Partial<Record<ShopItemId, number>>): ShopItemId {
  return (Object.keys(items).find((id) => isShopItemId(id)) as ShopItemId | undefined) ?? 'masterball'
}

/** Destinazioni dei viaggi: luoghi dipinti della mappa principale, senza luoghi nascosti né l'apertura. */
const travelMaps = maps.filter((entry) => entry.id in MAIN_MAP_COORDS && !getHiddenLocation(entry.id) && entry.id !== OPENING_TOWN_ID)
const REPEATABLE_KINDS: readonly InteractionAction['kind'][] = ['dialogue', 'heal', 'shop', 'travel', 'hold', 'penalty', 'check', 'duel', 'recap', 'manual']

/** Monete, percentuale e un oggetto: ciò che il giocatore perde in un furto o in una prova fallita. */
function LossFields({ legend, loss, onChange }: { legend: string; loss: InteractionLoss; onChange: (loss: InteractionLoss) => void }) {
  const item = sectionItem(loss.items)
  return <fieldset><legend>{legend}</legend>
    <label>Monete fisse<input type="number" min={0} max={1000000} value={loss.coins} onChange={(e) => onChange({ ...loss, coins: Number(e.target.value) })} /></label>
    <label>Percentuale delle monete possedute<input type="number" min={0} max={100} value={loss.coinsPercent} onChange={(e) => onChange({ ...loss, coinsPercent: Number(e.target.value) })} /></label>
    <label>Oggetto<select value={item} onChange={(e) => onChange({ ...loss, items: (loss.items[item] ?? 0) > 0 ? { [e.target.value]: loss.items[item] } : {} })}>
      {SHOP_ITEMS.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
    <label>Quantità<input type="number" min={0} max={999} value={loss.items[item] ?? 0} onChange={(e) => onChange({ ...loss, items: Number(e.target.value) > 0 ? { [item]: Number(e.target.value) } : {} })} /></label>
    <p className="interaction-note">Si toglie solo ciò che il giocatore possiede: monete e oggetti non scendono sotto zero.</p>
  </fieldset>
}

/** Monete e un oggetto: un premio della sfida fra i giocatori. */
function ResourceFields({ legend, resources, onChange }: { legend: string; resources: InteractionResources; onChange: (resources: InteractionResources) => void }) {
  const item = sectionItem(resources.items)
  return <fieldset><legend>{legend}</legend>
    <label>Monete<input type="number" min={0} max={1000000} value={resources.coins} onChange={(e) => onChange({ ...resources, coins: Number(e.target.value) })} /></label>
    <label>Oggetto<select value={item} onChange={(e) => onChange({ ...resources, items: (resources.items[item] ?? 0) > 0 ? { [e.target.value]: resources.items[item] } : {} })}>
      {SHOP_ITEMS.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}</select></label>
    <label>Quantità<input type="number" min={0} max={999} value={resources.items[item] ?? 0} onChange={(e) => onChange({ ...resources, items: Number(e.target.value) > 0 ? { [item]: Number(e.target.value) } : {} })} /></label>
  </fieldset>
}
const DUEL_REWARD_LABELS: Record<keyof DuelRewards, string> = { winner: 'Premio a chi vince', loser: 'Premio a chi perde', challenger: 'Premio a chi sfida', opponent: 'Premio a chi è sfidato' }

export function AdminInteractionEditor() {
  const interactions = useInteractionStore((s) => s.interactions)
  const save = useInteractionStore((s) => s.saveInteraction)
  const remove = useInteractionStore((s) => s.removeInteraction)
  const importCatalog = useInteractionStore((s) => s.importCatalog)
  const exportCatalog = useInteractionStore((s) => s.exportCatalog)
  const replaceDamagedCatalog = useInteractionStore((s) => s.replaceDamagedCatalog)
  const recovery = useInteractionRecoveryStatus((s) => s.recovery)
  const [acceptRecovery, setAcceptRecovery] = useState(false)
  const [mapId, setMapId] = useState('Venezia')
  const map = LOCAL_MAPS[mapId]
  const [draft, setDraft] = useState<InteractionDefinition>(() => createDraft(mapId, map.startNode))
  const [transfer, setTransfer] = useState('')
  const [message, setMessage] = useState('')
  const [dimensions, setDimensions] = useState({ width: 1619, height: 971 })
  const change = (patch: Partial<InteractionDefinition>) => setDraft((current) => ({ ...current, ...patch }))
  const changeNumber = (section: 'cost' | 'reward', key: 'coins' | 'items', value: string, itemId?: ShopItemId) => {
    const number = Number(value)
    const current = sectionItem(draft[section].items)
    change({ [section]: key === 'coins' ? { ...draft[section], coins: number } : { ...draft[section], items: number > 0 ? { [itemId ?? current]: number } : {} } })
  }
  const trainers = getAllenatoriInLuogo(contentPlaceOf(mapId))
  const bushes = [...new Set(INCONTRI.filter((entry) => entry.luogo === contentPlaceOf(mapId)).map((entry) => entry.cespuglio))].sort()
  const selectPoint = (nodeId: string) => {
    const existing = interactions.find((entry) => entry.mapId === mapId && entry.nodeId === nodeId)
    setDraft(existing ? structuredClone(existing) : createDraft(mapId, nodeId)); setMessage('')
  }
  const chooseAction = (kind: InteractionAction['kind']) => {
    const destination = travelMaps.find((entry) => entry.id !== mapId) ?? travelMaps[0]
    const action: InteractionAction = kind === 'trainer' ? { kind, trainerId: trainers[0]?.id ?? 0 }
      : kind === 'bush' ? { kind, bush: bushes[0] ?? 'A' } : kind === 'encounter' ? { kind, speciesId: POKEMON_BASE[0].id, level: 5 }
      : kind === 'hold' ? { kind, turns: 1 }
      : kind === 'travel' ? { kind, mapId: destination.id, nodeId: destination.startNode }
      : kind === 'penalty' ? { kind, loss: { ...emptyLoss(), coinsPercent: 50 } }
      : kind === 'check' ? { kind, die: 20, target: 11, successText: '', failureText: '', failure: emptyLoss(), failureHoldTurns: 0 }
      : kind === 'duel' ? { kind, rewards: emptyDuelRewards() }
      : kind === 'manual' ? { kind, successText: '', failureText: '' }
      : { kind } as InteractionAction
    change({ action, repeatable: kind === 'shop' || (REPEATABLE_KINDS.includes(kind) && draft.repeatable),
      ...(kind === 'shop' ? { cost: { coins: 0, items: {} }, reward: { coins: 0, items: {} } } : {}) })
  }
  const pointName = (id: string) => map.nodes.find((node) => node.id === id)?.label ?? id
  return <><section className="interaction-editor" aria-label="Editor delle interazioni">
    <h2>Interazioni dei pallini</h2>
    <p>I numeri compaiono soltanto in questo editor. Le strade e le posizioni rimangono quelle delle foto. Le interazioni e le strade bloccate del gioco sono già presenti: modificale qui come le tue.</p>
    {recovery && <section role="alert" aria-label="Recupero catalogo interazioni">
      <h3>Catalogo da recuperare</h3><p>{recovery.error}</p>
      <p>Le interazioni salvate sono sospese. L’originale è conservato: scaricalo prima di sostituirlo con un catalogo valido nell’area Importa / esporta.</p>
      <button type="button" className="arka-button-secondary" disabled={recovery.raw === null} onClick={() => download('arkamon-interazioni-originale-da-recuperare.json', recovery.raw!)}>Scarica originale da recuperare</button>
    </section>}
    <label>Luogo<select value={mapId} onChange={(e) => {
      const id = e.target.value; setMapId(id); setDraft(createDraft(id, LOCAL_MAPS[id].startNode)); setMessage('')
    }}>{maps.map((item) => <option key={item.id} value={item.id}>{placeLabel(item.id)}</option>)}</select></label>
    {getHiddenLocation(mapId) && <p className="interaction-note">Luogo nascosto raggiungibile da {placeLabel(getHiddenLocation(mapId)!.origin)}{getHiddenLocation(mapId)!.requiresAllGyms ? ': l’accesso conserva il requisito delle otto palestre' : ''}. Nessun contenuto viene creato automaticamente.</p>}
    <div className="interaction-editor-map" role="group" aria-label="Scegli un pallino sulla mappa">
      <img src={assetUrl(map.image)} alt={`Riferimento ${mapId}`} onLoad={(e) => setDimensions({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })} />
      {map.nodes.map((node) => <button type="button" key={node.id} aria-label={`Modifica ${node.label ?? node.id}`} aria-pressed={draft.nodeId === node.id}
        style={{ left: `${node.x}%`, top: `${node.y}%` }} onClick={() => selectPoint(node.id)}>{(node.label ?? node.id).replace('Punto ', '')}</button>)}
    </div>
    <div className="interaction-editor-fields">
      <label>Pallino<select value={draft.nodeId} onChange={(e) => selectPoint(e.target.value)}>{map.nodes.map((node) => <option key={node.id} value={node.id}>{node.label ?? node.id} · {node.id}</option>)}</select></label>
      <PointNameFields mapId={mapId} nodeId={draft.nodeId} />
      <label>Interazione esistente<select value={interactions.some((entry) => entry.id === draft.id) ? draft.id : ''} onChange={(e) => {
        const entry = interactions.find((item) => item.id === e.target.value)
        if (entry) setDraft(structuredClone(entry)); else setDraft(createDraft(mapId, draft.nodeId))
      }}><option value="">Nuova interazione</option>{interactions.filter((entry) => entry.mapId === mapId).map((entry) => <option key={entry.id} value={entry.id}>{pointName(entry.nodeId)} · {entry.title}</option>)}</select></label>
      <label>Titolo<input maxLength={120} value={draft.title} onChange={(e) => change({ title: e.target.value })} /></label>
      <label>Dialogo o istruzioni<textarea rows={4} maxLength={4000} value={draft.dialogue} onChange={(e) => change({ dialogue: e.target.value })} /></label>
      <label>Esito (solo per chi completa: giornale, informazione, risposta)<textarea rows={3} maxLength={4000} value={draft.outcome ?? ''} onChange={(e) => change({ outcome: e.target.value || undefined })} /></label>
      <label>Completamento<select value={draft.scope} onChange={(e) => change({ scope: e.target.value as InteractionDefinition['scope'] })}>
        <option value="player">Indipendente per ogni giocatore</option><option value="shared">Condiviso: completa il primo giocatore</option>
      </select></label>
      <p className="interaction-note">Nel completamento condiviso il premio va soltanto al giocatore che completa per primo. I requisiti riguardano sempre il giocatore che agisce.</p>
      <label>Quando parte<select value={interactionTrigger(draft)} onChange={(e) => {
        const trigger = e.target.value as InteractionTrigger
        const automatic = isAutomaticTrigger(trigger)
        const allowed = ARRIVAL_ACTION_KINDS.includes(draft.action.kind)
        change({ trigger, ...(automatic ? { cost: { coins: 0, items: {} } } : {}), ...(trigger !== 'arrival' ? { arrivalNeedsBothPlayers: undefined } : {}),
          ...(trigger === 'capture' ? { captureSpecies: draft.captureSpecies ?? [] } : { captureSpecies: undefined }) })
        if (automatic && !allowed) chooseAction('dialogue')
      }}>
        <option value="interact">Col comando «Interagisci» (conclude il turno)</option>
        <option value="arrival">Da solo, all’arrivo sul pallino (non consuma azioni)</option>
        <option value="victory">Da solo, dopo una battaglia vinta su questo pallino</option>
        <option value="capture">Da solo, alla cattura di una delle specie indicate (ovunque)</option>
      </select></label>
      {interactionTrigger(draft) === 'capture' && <label>Id delle specie, separati da virgole<input value={(draft.captureSpecies ?? []).join(', ')} onChange={(e) => change({ captureSpecies: e.target.value.split(',').map((part) => Number(part.trim())).filter((id) => Number.isInteger(id) && id > 0) })} /></label>}
      {interactionTrigger(draft) === 'arrival' && <label className="interaction-check"><input type="checkbox" checked={!!draft.arrivalNeedsBothPlayers} onChange={(e) => change({ arrivalNeedsBothPlayers: e.target.checked || undefined })} />Solo quando anche l’altro giocatore è già in questo luogo</label>}
      <label>Attività<select value={draft.action.kind} onChange={(e) => chooseAction(e.target.value as InteractionAction['kind'])}>
        <option value="dialogue">Dialogo / missione / ricompensa</option>{/* Infermerie rimosse (21 novembre 2026): la cura avviene a fine battaglia. Resta visibile solo per le voci già salvate. */}{draft.action.kind === 'heal' && <option value="heal">Cura della squadra (non più necessaria)</option>}
        <option value="shop" disabled={!hasArkaStore(mapId) || isAutomaticTrigger(interactionTrigger(draft))}>Arkastore</option>
        <option value="trainer" disabled={!trainers.length || isAutomaticTrigger(interactionTrigger(draft))}>Allenatore esistente</option><option value="bush" disabled={!bushes.length || isAutomaticTrigger(interactionTrigger(draft))}>Cespuglio esistente</option><option value="encounter" disabled={isAutomaticTrigger(interactionTrigger(draft))}>Incontro definito dalla regia</option>
        <option value="hold">Fermo (salta dei turni)</option>
        <option value="travel" disabled={isAutomaticTrigger(interactionTrigger(draft))}>Viaggio verso un altro luogo</option>
        <option value="penalty">Furto o multa</option>
        <option value="check">Prova col dado</option>
        <option value="manual">Prova dal vivo (Successo o Fallimento)</option>
        <option value="duel" disabled={isAutomaticTrigger(interactionTrigger(draft))}>Sfida 1 contro 1 fra i giocatori</option>
        <option value="recap" disabled={isAutomaticTrigger(interactionTrigger(draft))}>Riepilogo della gara fra i giocatori</option>
      </select></label>
      {draft.action.kind === 'duel' && <>
        <p className="interaction-note">La sfida parte solo se l’altro giocatore è sullo stesso pallino. Chi interagisce è lo sfidante; le squadre restano dei giocatori e a fine lotta tornano in forma. Niente EXP e niente monete oltre ai premi indicati qui.</p>
        {(Object.keys(DUEL_REWARD_LABELS) as (keyof DuelRewards)[]).map((key) => <ResourceFields key={key} legend={DUEL_REWARD_LABELS[key]} resources={draft.action.kind === 'duel' ? draft.action.rewards[key] : { coins: 0, items: {} }}
          onChange={(resources) => { if (draft.action.kind === 'duel') change({ action: { kind: 'duel', rewards: { ...draft.action.rewards, [key]: resources } } }) }} />)}
      </>}
      {draft.action.kind === 'hold' && <label>Turni da saltare<input type="number" min={1} max={5} value={draft.action.turns} onChange={(e) => { if (draft.action.kind === 'hold') change({ action: { ...draft.action, turns: Number(e.target.value) } }) }} /></label>}
      {draft.action.kind === 'travel' && (() => {
        const destination = LOCAL_MAPS[draft.action.mapId]
        return <>
          <label>Luogo di arrivo<select value={draft.action.mapId} onChange={(e) => change({ action: { kind: 'travel', mapId: e.target.value, nodeId: LOCAL_MAPS[e.target.value].startNode } })}>
            {travelMaps.filter((entry) => entry.id !== mapId).map((entry) => <option key={entry.id} value={entry.id}>{placeLabel(entry.id)}</option>)}</select></label>
          <label>Pallino di arrivo<select value={draft.action.nodeId} onChange={(e) => { if (draft.action.kind === 'travel') change({ action: { ...draft.action, nodeId: e.target.value } }) }}>
            {destination?.nodes.map((node) => <option key={node.id} value={node.id}>{node.label}</option>)}</select></label>
          <p className="interaction-note">Il costo del biglietto si indica in «Costo all’avvio». Il viaggio conclude il turno e mostra il luogo di arrivo.</p>
        </>
      })()}
      {draft.action.kind === 'penalty' && <LossFields legend="Che cosa perde il giocatore" loss={draft.action.loss} onChange={(loss) => change({ action: { kind: 'penalty', loss } })} />}
      {draft.action.kind === 'manual' && <>
        <label>Testo della riuscita<textarea maxLength={1000} value={draft.action.successText} onChange={(e) => { if (draft.action.kind === 'manual') change({ action: { ...draft.action, successText: e.target.value } }) }} /></label>
        <label>Testo del fallimento<textarea maxLength={1000} value={draft.action.failureText} onChange={(e) => { if (draft.action.kind === 'manual') change({ action: { ...draft.action, failureText: e.target.value } }) }} /></label>
      </>}
      {draft.action.kind === 'check' && <>
        <label>Dado<select value={draft.action.die} onChange={(e) => { if (draft.action.kind === 'check') { const die = Number(e.target.value) as 6 | 20; change({ action: { ...draft.action, die, target: Math.min(draft.action.target, die) } }) } }}>
          <option value={6}>d6</option><option value={20}>d20</option></select></label>
        <label>Riesce con un tiro di almeno<input type="number" min={1} max={draft.action.die} value={draft.action.target} onChange={(e) => { if (draft.action.kind === 'check') change({ action: { ...draft.action, target: Number(e.target.value) } }) }} /></label>
        <label>Testo della riuscita<textarea maxLength={1000} value={draft.action.successText} onChange={(e) => { if (draft.action.kind === 'check') change({ action: { ...draft.action, successText: e.target.value } }) }} /></label>
        <label>Testo del fallimento<textarea maxLength={1000} value={draft.action.failureText} onChange={(e) => { if (draft.action.kind === 'check') change({ action: { ...draft.action, failureText: e.target.value } }) }} /></label>
        <LossFields legend="In caso di fallimento il giocatore perde" loss={draft.action.failure} onChange={(failure) => { if (draft.action.kind === 'check') change({ action: { ...draft.action, failure } }) }} />
        <label>Turni di fermo in caso di fallimento<input type="number" min={0} max={5} value={draft.action.failureHoldTurns} onChange={(e) => { if (draft.action.kind === 'check') change({ action: { ...draft.action, failureHoldTurns: Number(e.target.value) } }) }} /></label>
        <p className="interaction-note">La ricompensa al completamento va solo a chi riesce la prova.</p>
      </>}
      {draft.action.kind === 'trainer' && <>
        <label>Allenatore<select value={draft.action.trainerId} onChange={(e) => { if (draft.action.kind === 'trainer') change({ action: { ...draft.action, trainerId: Number(e.target.value) } }) }}>{trainers.map((trainer) => <option value={trainer.id} key={trainer.id}>{trainer.nome} · {trainer.tipo}</option>)}</select></label>
        <label>Monete in più (o in meno) alla vittoria<input type="number" min={-100000} max={100000} value={draft.action.coins?.win ?? 0} onChange={(e) => { if (draft.action.kind === 'trainer') { const coins = { win: Number(e.target.value), loss: draft.action.coins?.loss ?? 0 }; change({ action: { kind: 'trainer', trainerId: draft.action.trainerId, ...(coins.win || coins.loss ? { coins } : {}) } }) } }} /></label>
        <label>Monete in più (o in meno) alla sconfitta<input type="number" min={-100000} max={100000} value={draft.action.coins?.loss ?? 0} onChange={(e) => { if (draft.action.kind === 'trainer') { const coins = { win: draft.action.coins?.win ?? 0, loss: Number(e.target.value) }; change({ action: { kind: 'trainer', trainerId: draft.action.trainerId, ...(coins.win || coins.loss ? { coins } : {}) } }) } }} /></label>
        <p className="interaction-note">Si sommano alla vincita (+200, +1000 per un Capopalestra) o alla perdita (−200) normali: −200 alla vittoria per un allenatore che non paga, −200 alla sconfitta per uno che ruba il doppio.</p>
      </>}
      {draft.action.kind === 'bush' && <label>Cespuglio<select value={draft.action.bush} onChange={(e) => change({ action: { kind: 'bush', bush: e.target.value } })}>{bushes.map((bush) => <option key={bush}>{bush}</option>)}</select></label>}
      {draft.action.kind === 'encounter' && <>
        <label>Specie<select value={draft.action.speciesId} onChange={(e) => { if (draft.action.kind === 'encounter') change({ action: { ...draft.action, speciesId: Number(e.target.value) } }) }}>{POKEMON_BASE.map((species) => <option key={species.id} value={species.id}>{species.nome}</option>)}</select></label>
        <label>Livello incontro<input type="number" min={5} max={100} value={draft.action.level} onChange={(e) => { if (draft.action.kind === 'encounter') change({ action: { ...draft.action, level: Number(e.target.value) } }) }} /></label>
        <label><input type="checkbox" checked={!!draft.action.noCapture} onChange={(e) => { if (draft.action.kind === 'encounter') change({ action: { ...draft.action, noCapture: e.target.checked || undefined } }) }} /> Senza cattura (si sconfigge soltanto)</label>
      </>}
      <label className="interaction-check"><input type="checkbox" checked={draft.enabled} onChange={(e) => change({ enabled: e.target.checked })} />Disponibile nel gioco</label>
      <label className="interaction-check"><input type="checkbox" disabled={!REPEATABLE_KINDS.includes(draft.action.kind) || draft.action.kind === 'shop'} checked={draft.repeatable} onChange={(e) => change({ repeatable: e.target.checked })} />Ripetibile, senza premio (non per battaglie, cespugli e incontri)</label>
      <fieldset><legend>Requisiti, controllati prima di consumare il turno</legend>
        <label>Livello minimo in squadra<input type="number" min={0} max={100} value={draft.requirements.minLevel} onChange={(e) => change({ requirements: { ...draft.requirements, minLevel: Number(e.target.value) } })} /></label>
        <label>Monete minime possedute<input type="number" min={0} max={1000000} value={draft.requirements.minCoins} onChange={(e) => change({ requirements: { ...draft.requirements, minCoins: Number(e.target.value) } })} /></label>
        <label>Medaglie minime (di qualunque palestra)<input type="number" min={0} max={8} value={draft.requirements.minGyms ?? 0} onChange={(e) => change({ requirements: { ...draft.requirements, minGyms: Number(e.target.value) || undefined } })} /></label>
        <label className="interaction-check"><input type="checkbox" checked={!!draft.requirements.withOtherPlayer} onChange={(e) => change({ requirements: { ...draft.requirements, withOtherPlayer: e.target.checked || undefined } })} />Anche l’altro giocatore deve essere su questo pallino</label>
        <label>Sacchettini Supremi minimi posseduti<input type="number" min={0} max={999} value={draft.requirements.items.masterball ?? 0} onChange={(e) => change({ requirements: { ...draft.requirements, items: { masterball: Number(e.target.value) } } })} /></label>
        <div>Medaglie richieste</div>{ALLENATORI.filter((trainer) => trainer.tipo === 'Capopalestra').map((trainer) => <label key={trainer.id} className="interaction-check"><input type="checkbox" checked={draft.requirements.gymIds.includes(trainer.id)} onChange={(e) => change({ requirements: { ...draft.requirements, gymIds: e.target.checked ? [...draft.requirements.gymIds, trainer.id] : draft.requirements.gymIds.filter((id) => id !== trainer.id) } })} />{trainer.luogo}</label>)}
        <div>Tappe precedenti (anche in altre città)</div><p className="interaction-note">Sono selezionabili solo attività che registrano un completamento. Dialoghi e cure ripetibili, come i negozi, non possono essere prerequisiti.</p>{completionPrerequisiteOptions(interactions, draft).map((entry) => <label key={entry.id} className="interaction-check"><input type="checkbox" checked={draft.requirements.completedInteractions.includes(entry.id)} onChange={(e) => change({ requirements: { ...draft.requirements, completedInteractions: e.target.checked ? [...draft.requirements.completedInteractions, entry.id] : draft.requirements.completedInteractions.filter((id) => id !== entry.id) } })} />{entry.mapId.replace(/_/g, ' ')} · {entry.title}{entry.repeatable ? ' · Requisito storico impossibile: deselezionalo per correggerlo.' : ''}</label>)}
      </fieldset>
      {(['cost', 'reward'] as const).map((section) => <fieldset key={section} disabled={draft.action.kind === 'shop' || (section === 'cost' && isAutomaticTrigger(interactionTrigger(draft)))}><legend>{section === 'cost' ? 'Costo all’avvio' : 'Ricompensa al completamento'}</legend>
        <label>{section === 'cost' ? 'Monete da spendere' : 'Monete da assegnare'}<input type="number" min={0} max={1000000} value={draft[section].coins} onChange={(e) => changeNumber(section, 'coins', e.target.value)} /></label>
        <label>{section === 'cost' ? 'Oggetto da spendere' : 'Oggetto da assegnare'}<select value={sectionItem(draft[section].items)} onChange={(e) => changeNumber(section, 'items', String(draft[section].items[sectionItem(draft[section].items)] ?? 0), e.target.value as ShopItemId)}>
          {SHOP_ITEMS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Quantità<input type="number" min={0} max={999} value={draft[section].items[sectionItem(draft[section].items)] ?? 0} onChange={(e) => changeNumber(section, 'items', e.target.value)} /></label>
      </fieldset>)}
      <p className="interaction-note">Gli eventi all’arrivo partono una volta sola (salvo se ripetibili), senza consumare azioni e senza costo; un fermo chiude subito il turno. Chi è fermo comincia i turni successivi senza azioni e può solo passarli.</p>
      <p className="interaction-note">L’interazione conclude il turno: due movimenti oppure un movimento e un’interazione. L’Arkastore si apre gratuitamente; solo l’acquisto del carrello conclude il turno. Negli incontri il costo viene speso all’avvio; il premio aggiuntivo arriva solo alla vittoria o cattura. Restano le ricompense ordinarie degli allenatori.</p>
      <div className="interaction-actions"><button className="arka-button" disabled={!!recovery} onClick={() => setMessage(save(draft) ?? 'Interazione salvata.')}>Salva interazione</button>
        <button className="arka-button-secondary" onClick={() => { setDraft(createDraft(mapId, draft.nodeId)); setMessage('Nuova interazione sul pallino selezionato.') }}>Nuova sul pallino</button>
        <button className="arka-button-secondary" disabled={!interactions.some((entry) => entry.id === draft.id)} onClick={() => { const error = remove(draft.id); setMessage(error ?? 'Interazione eliminata.'); if (!error) setDraft(createDraft(mapId, draft.nodeId)) }}>Elimina interazione</button>
      </div>
    </div>
    <p role="status" aria-live="polite">{message}</p>
    <details><summary>Importa / esporta e Tiled</summary>
      <p>Il catalogo JSON contiene tutte le mappe. Il file Tiled modifica soltanto le interazioni del luogo selezionato: coordinate e collegamenti del gioco non vengono riscritti. Metti il file Tiled accanto al PNG originale per visualizzare lo sfondo.</p>
      <label>Configurazione delle interazioni<textarea rows={8} value={transfer} onChange={(e) => setTransfer(e.target.value)} /></label>
      <div className="interaction-actions">
        <button className="arka-button-secondary" disabled={!!recovery} onClick={() => setTransfer(exportCatalog())}>Prepara esportazione</button>
        <button className="arka-button-secondary" disabled={!!recovery} onClick={() => download('arkamon-interazioni.json', exportCatalog())}>Scarica catalogo</button>
        <button className="arka-button" disabled={!!recovery} onClick={() => { const error = importCatalog(transfer); setMessage(error ?? 'Catalogo importato.'); if (!error) setDraft(createDraft(mapId, map.startNode)) }}>Sostituisci catalogo con questo JSON</button>
        <button className="arka-button-secondary" disabled={!!recovery} onClick={() => download(`${mapId}.tmj`, exportTiledInteractions(map, interactions, dimensions.width, dimensions.height))}>Esporta luogo per Tiled</button>
        <button className="arka-button-secondary" disabled={!!recovery} onClick={() => {
          const result = importTiledInteractions(transfer, interactions)
          if (result.error) setMessage(result.error)
          else setMessage(importCatalog(JSON.stringify({ version: 1, interactions: result.interactions })) ?? 'Interazioni del luogo importate da Tiled.')
        }}>Importa proprietà Tiled</button>
      </div>
      {recovery && <div>
        <label><input type="checkbox" checked={acceptRecovery} onChange={event => setAcceptRecovery(event.target.checked)} />Ho conservato l’originale e autorizzo la sostituzione con il catalogo JSON qui sopra.</label>
        <button type="button" className="arka-button" disabled={!acceptRecovery} onClick={() => {
          const error = replaceDamagedCatalog(transfer); setMessage(error ?? 'Catalogo recuperato e salvato.'); if (!error) { setAcceptRecovery(false); setDraft(createDraft(mapId, map.startNode)) }
        }}>Sostituisci archivio da recuperare</button>
      </div>}
    </details>
  </section>
  {/* Sezione separata: le etichette e lo stato dell'editor delle interazioni restano univoci. */}
  <AdminRoadBlockEditor /></>
}
