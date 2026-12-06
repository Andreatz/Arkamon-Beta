import { useMemo, useState } from 'react'
import { ALLENATORI, POKEMON_BASE, getPokemon } from '@/data'
import { calcolaHPMax } from '@/engine/battleEngine'
import {
  GOD_MODE_LEVEL_MAX, GOD_MODE_LEVEL_MIN, godModeAdd, godModeHeal, godModeHp, godModeLevel, godModeMove, godModeName,
  godModeRemove, godModeReplace, godModeSpecies, godModeStatus,
} from '@/engine/godMode'
import { creaIstanza } from '@/engine/pokemonFactory'
import { SHOP_ITEMS, type ShopItemId } from '@/shop/catalog'
import { LOCAL_MAPS } from '@/data/localMaps'
import { GYM_ATTEMPTS, gymLosses } from '@/engine/gymAttempts'
import { placeLabel } from '@/utils/placeLabel'
import { useGameStore } from '@/store/gameStore'
import type { PokemonIstanza, StatoAlterato, StatoGiocatore } from '@/types'

const STATUSES: StatoAlterato[] = ['Paralizzato', 'Confuso', 'Addormentato', 'Avvelenato']
const GYMS = ALLENATORI.filter((trainer) => trainer.tipo === 'Capopalestra')
const PLACES = Object.keys(LOCAL_MAPS).sort((a, b) => placeLabel(a).localeCompare(placeLabel(b), 'it'))
const nodeNumber = (label: string | undefined, id: string) => Number(/\d+/.exec(label ?? id)?.[0] ?? 0)
const field = 'min-w-0 rounded border border-[var(--arka-border)] bg-[var(--arka-bg)] p-2'
const button = 'rounded border border-[var(--arka-border)] px-3 py-2'

/** Riga di un Arkamon: le modifiche restano in bozza finché non si preme «Applica». */
function CreatureRow({ pokemon, place, onApply, onMove, onRemove }: {
  pokemon: PokemonIstanza; place: string
  onApply: (next: PokemonIstanza) => void; onMove: () => void; onRemove: () => void
}) {
  const [specieId, setSpecieId] = useState(pokemon.specieId)
  const [nome, setNome] = useState(pokemon.nome)
  const [livello, setLivello] = useState(String(pokemon.livello))
  const [hp, setHp] = useState(String(pokemon.hp))
  const [stato, setStato] = useState<StatoAlterato | ''>(pokemon.stato?.tipo ?? '')
  const draft = () => {
    let next = godModeSpecies(pokemon, specieId)
    next = godModeLevel(next, Number(livello))
    if (Number(hp) !== pokemon.hp || specieId === pokemon.specieId && Number(livello) === pokemon.livello) next = godModeHp(next, Number(hp))
    next = godModeName(next, nome)
    return godModeStatus(next, stato || null)
  }
  const label = `${pokemon.nome} (${place})`
  return <div className="grid gap-2 rounded border border-[var(--arka-border)] p-2" data-god-mode-creature={pokemon.istanzaId}>
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><strong>{label}</strong>
      <span>Lv. {pokemon.livello} · {pokemon.hp}/{calcolaHPMax(pokemon)} HP{pokemon.stato ? ` · ${pokemon.stato.tipo}` : ''}</span></div>
    <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)] gap-2">
      <select className={field} aria-label={`Specie di ${label}`} value={specieId} onChange={(e) => setSpecieId(Number(e.target.value))}>
        {POKEMON_BASE.map((species) => <option key={species.id} value={species.id}>{species.id} · {species.nome}</option>)}
      </select>
      <input className={field} aria-label={`Nome di ${label}`} value={nome} maxLength={24} onChange={(e) => setNome(e.target.value)} />
    </div>
    <div className="grid grid-cols-3 gap-2">
      <label className="grid text-xs">Livello<input className={field} type="number" min={GOD_MODE_LEVEL_MIN} max={GOD_MODE_LEVEL_MAX} aria-label={`Livello di ${label}`} value={livello} onChange={(e) => setLivello(e.target.value)} /></label>
      <label className="grid text-xs">HP<input className={field} type="number" min={0} aria-label={`HP di ${label}`} value={hp} onChange={(e) => setHp(e.target.value)} /></label>
      <label className="grid text-xs">Status<select className={field} aria-label={`Status di ${label}`} value={stato} onChange={(e) => setStato(e.target.value as StatoAlterato | '')}>
        <option value="">Nessuno</option>{STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
      </select></label>
    </div>
    <div className="flex flex-wrap gap-2">
      <button className={`${button} font-bold`} onClick={() => onApply(draft())}>Applica</button>
      <button className={button} onClick={() => onApply(godModeHeal(pokemon))}>Cura</button>
      <button className={button} onClick={onMove}>{place === 'squadra' ? 'Nel deposito' : 'In squadra'}</button>
      <button className={button} onClick={onRemove}>Rimuovi</button>
    </div>
  </div>
}

/**
 * God Mode (5 dicembre 2026, richiesta dell'utente): monete, oggetti, Arkamon (specie, nome, livello, HP, status),
 * squadra e deposito, medaglie e azioni del turno di ciascun giocatore. Si apre dalla Modalità Admin.
 */
export function AdminGodModePanel() {
  const [playerId, setPlayerId] = useState<1 | 2>(1)
  const player = useGameStore((state) => state[playerId === 1 ? 'giocatore1' : 'giocatore2'])
  const otherName = useGameStore((state) => state[playerId === 1 ? 'giocatore2' : 'giocatore1'].nome)
  const inBattle = useGameStore((state) => !!state.battaglia)
  const turn = useGameStore((state) => state.turnoOverworld)
  const [message, setMessage] = useState('')
  const [coins, setCoins] = useState('')
  const [items, setItems] = useState<Partial<Record<ShopItemId, string>>>({})
  const [newSpecies, setNewSpecies] = useState(POKEMON_BASE[0]?.id ?? 1)
  const [newLevel, setNewLevel] = useState('5')
  const [depositFilter, setDepositFilter] = useState('')
  const position = useGameStore((state) => state[playerId === 1 ? 'posizione1' : 'posizione2'])
  const localPositions = useGameStore((state) => state[playerId === 1 ? 'posizioniLocali1' : 'posizioniLocali2'])
  const [place, setPlace] = useState('')
  const [node, setNode] = useState('')
  const here = position.luogo ?? ''
  const targetPlace = place || here || 'Venezia'
  const targetMap = LOCAL_MAPS[targetPlace]
  const nodes = targetMap ? [...targetMap.nodes].sort((a, b) => nodeNumber(a.label, a.id) - nodeNumber(b.label, b.id)) : []
  const targetNode = node && nodes.some((entry) => entry.id === node) ? node : (localPositions[targetPlace] ?? targetMap?.startNode ?? '')

  const apply = (patch: Parameters<ReturnType<typeof useGameStore.getState>['godMode']>[1], azioni?: number) =>
    setMessage(useGameStore.getState().godMode(playerId, patch, azioni).message)
  const update = (next: Pick<StatoGiocatore, 'squadra' | 'deposito'> | null, failure: string) => {
    if (!next) { setMessage(failure); return }
    apply({ squadra: next.squadra, deposito: next.deposito })
  }
  const deposit = useMemo(() => {
    const needle = depositFilter.trim().toLowerCase()
    return Object.entries(player.deposito)
      .filter(([, pokemon]) => !needle || pokemon.nome.toLowerCase().includes(needle) || (getPokemon(pokemon.specieId)?.nome ?? '').toLowerCase().includes(needle))
      .slice(0, 60)
  }, [player.deposito, depositFilter])
  const name = player.nome || `Giocatore ${playerId}`

  return <section aria-label="God Mode" className="space-y-5" data-god-mode>
    <div><h3 className="text-lg font-bold">God Mode</h3>
      <p className="mt-2">Cambia a piacere i dati dei giocatori. Le regole del gioco (fascia di livelli, prezzi, catture) non valgono qui. Ogni modifica si salva subito nella partita.</p></div>
    <div className="flex gap-2" role="group" aria-label="Giocatore">
      {([1, 2] as const).map((id) => <button key={id} className={`${button} ${playerId === id ? 'font-bold' : ''}`} aria-pressed={playerId === id}
        onClick={() => { setPlayerId(id); setItems({}); setCoins(''); setMessage(''); setPlace(''); setNode('') }}>{id === playerId ? name : otherName || `Giocatore ${id}`} · G{id}</button>)}
    </div>
    {inBattle && <p role="alert">C’è una battaglia in corso: concludila per modificare i giocatori.</p>}
    <fieldset disabled={inBattle} className="space-y-5">
      <legend className="sr-only">Dati di {name}</legend>

      <section className="space-y-2" aria-label="Monete e turno"><h4 className="font-bold">Monete e turno</h4>
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid text-sm">Monete (ora {player.monete.toLocaleString('it-IT')})<input className={field} type="number" min={0} aria-label="Monete" value={coins} placeholder={String(player.monete)} onChange={(e) => setCoins(e.target.value)} /></label>
          <button className={`${button} font-bold`} onClick={() => apply({ monete: Number(coins || player.monete) })}>Imposta</button>
          <button className={button} onClick={() => apply({ monete: player.monete + 1000 })}>+1.000</button>
          <button className={button} onClick={() => apply({ monete: player.monete + 10000 })}>+10.000</button>
        </div>
        {turn.giocatoreAttivo === playerId && <div className="flex flex-wrap items-center gap-2"><span>Azioni del turno: {turn.azioniRimaste}</span>
          {[0, 1, 2].map((value) => <button key={value} className={button} onClick={() => apply({}, value)}>{value}</button>)}</div>}
      </section>

      <section className="space-y-2" aria-label="Teletrasporto"><h4 className="font-bold">Teletrasporto</h4>
        <p className="text-sm">Ora {here ? `a ${placeLabel(here)}` : 'sulla mappa principale'}{here && localPositions[here] ? ` · ${LOCAL_MAPS[here]?.nodes.find((entry) => entry.id === localPositions[here])?.label ?? localPositions[here]}` : ''}. Il viaggio non consuma azioni e non fa partire gli eventi all’arrivo.</p>
        <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] items-end gap-2">
          <label className="grid text-sm">Luogo<select className={field} aria-label="Luogo del teletrasporto" value={targetPlace} onChange={(e) => { setPlace(e.target.value); setNode('') }}>
            {PLACES.map((id) => <option key={id} value={id}>{placeLabel(id)}</option>)}</select></label>
          <label className="grid text-sm">Pallino<select className={field} aria-label="Pallino del teletrasporto" value={targetNode} onChange={(e) => setNode(e.target.value)}>
            {nodes.map((entry) => <option key={entry.id} value={entry.id}>{entry.label ?? entry.id}{entry.id === targetMap?.startNode ? ' (ingresso)' : ''}</option>)}</select></label>
          <button className={`${button} font-bold`} disabled={!targetNode} onClick={() => { setMessage(useGameStore.getState().godModeTeleport(playerId, targetPlace, targetNode).message); setPlace(''); setNode('') }}>Teletrasporta</button>
        </div>
      </section>

      <section className="space-y-2" aria-label="Oggetti"><h4 className="font-bold">Oggetti</h4>
        <div className="grid grid-cols-[minmax(0,1fr)_90px] gap-x-2 gap-y-1">
          {SHOP_ITEMS.map((item) => <label key={item.id} className="contents"><span className="self-center text-sm">{item.name}</span>
            <input className={field} type="number" min={0} aria-label={`Quantità di ${item.name}`} value={items[item.id] ?? String(player.inventario[item.id] ?? 0)}
              onChange={(e) => setItems({ ...items, [item.id]: e.target.value })} /></label>)}
        </div>
        <button className={`${button} font-bold`} onClick={() => {
          const inventario = { ...player.inventario }
          for (const [id, value] of Object.entries(items) as [ShopItemId, string][]) inventario[id] = Math.max(0, Math.min(999_999, Math.round(Number(value) || 0)))
          apply({ inventario }); setItems({})
        }}>Salva oggetti</button>
      </section>

      <section className="space-y-2" aria-label="Medaglie"><h4 className="font-bold">Medaglie (capipalestra sconfitti)</h4>
        <div className="grid grid-cols-2 gap-1">{GYMS.map((gym) => <label key={gym.id} className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={player.allenatoriSconfitti.has(gym.id)} onChange={(e) => {
            const next = new Set(player.allenatoriSconfitti)
            if (e.target.checked) next.add(gym.id); else next.delete(gym.id)
            apply({ allenatoriSconfitti: next })
          }} />{gym.nome} · {gym.luogo}</label>)}</div>
        {/* 6 dicembre 2026: due tentativi per medaglia; qui si azzerano le sconfitte. */}
        <div className="grid grid-cols-2 gap-1">{GYMS.filter((gym) => gymLosses(player, gym.id) > 0).map((gym) => <div key={gym.id} className="flex items-center gap-2 text-sm">
          <span>{gym.luogo}: {gymLosses(player, gym.id)}/{GYM_ATTEMPTS} sconfitte</span>
          <button className={button} onClick={() => {
            const { [gym.id]: _removed, ...rest } = player.sconfittePalestra ?? {}
            apply({ sconfittePalestra: rest })
          }}>Azzera</button></div>)}</div>
      </section>

      <section className="space-y-2" aria-label="Aggiungi un Arkamon"><h4 className="font-bold">Aggiungi un Arkamon</h4>
        <div className="grid grid-cols-[minmax(0,2fr)_80px] gap-2">
          <select className={field} aria-label="Specie del nuovo Arkamon" value={newSpecies} onChange={(e) => setNewSpecies(Number(e.target.value))}>
            {POKEMON_BASE.map((species) => <option key={species.id} value={species.id}>{species.id} · {species.nome}</option>)}
          </select>
          <input className={field} type="number" min={GOD_MODE_LEVEL_MIN} max={GOD_MODE_LEVEL_MAX} aria-label="Livello del nuovo Arkamon" value={newLevel} onChange={(e) => setNewLevel(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">{(['squadra', 'deposito'] as const).map((where) => <button key={where} className={button} onClick={() => {
          const created = creaIstanza(newSpecies, GOD_MODE_LEVEL_MIN)
          if (!created) return
          update(godModeAdd(player, godModeLevel(created, Number(newLevel)), where), 'Non c’è posto nel deposito.')
        }}>{where === 'squadra' ? 'In squadra' : 'Nel deposito'}</button>)}</div>
      </section>

      <section className="space-y-2" aria-label="Squadra"><h4 className="font-bold">Squadra ({player.squadra.length}/6)</h4>
        {player.squadra.map((pokemon) => <CreatureRow key={`${pokemon.istanzaId}:${pokemon.specieId}:${pokemon.livello}:${pokemon.hp}:${pokemon.stato?.tipo ?? ''}:${pokemon.nome}`} pokemon={pokemon} place="squadra"
          onApply={(next) => update(godModeReplace(player, next), '')}
          onMove={() => update(godModeMove(player, pokemon.istanzaId), 'La squadra deve tenere almeno un Arkamon e il deposito deve avere posto.')}
          onRemove={() => player.squadra.length > 1 ? update(godModeRemove(player, pokemon.istanzaId), '') : setMessage('La squadra deve tenere almeno un Arkamon.')} />)}
      </section>

      <section className="space-y-2" aria-label="Deposito"><h4 className="font-bold">Deposito ({Object.keys(player.deposito).length})</h4>
        <input className={`${field} w-full`} aria-label="Cerca nel deposito" placeholder="Cerca per nome o specie" value={depositFilter} onChange={(e) => setDepositFilter(e.target.value)} />
        {deposit.map(([key, pokemon]) => <CreatureRow key={`${key}:${pokemon.istanzaId}:${pokemon.specieId}:${pokemon.livello}:${pokemon.hp}:${pokemon.stato?.tipo ?? ''}:${pokemon.nome}`} pokemon={pokemon} place={`deposito ${key.replace(':', ' · ')}`}
          onApply={(next) => update(godModeReplace(player, next), '')}
          onMove={() => update(godModeMove(player, pokemon.istanzaId), 'La squadra è piena.')}
          onRemove={() => update(godModeRemove(player, pokemon.istanzaId), '')} />)}
        {Object.keys(player.deposito).length > deposit.length && !depositFilter && <p className="text-sm">Mostrati i primi 60: usa la ricerca per gli altri.</p>}
      </section>
    </fieldset>
    <p role="status">{message}</p>
  </section>
}
