import { describe, expect, it } from 'vitest'
import { ALLENATORI, squadraAllenatore, getPokemon } from '@/data'
import { creaIstanza } from '@/store/gameStore'
import { emptyLeagueProgress, leagueConfigurationProblems, leagueFromDatabase, leagueOpponents, makeLeagueBattle, normalizeLeagueConfiguration, type LeagueConfiguration } from './leagueModel'
import { validatePortableLeague } from '@/readiness/campaignPackage'

const resolve = (trainer: Parameters<typeof squadraAllenatore>[0], starter: number | null) => squadraAllenatore(trainer, starter)

describe('Lega dal Database e Superquattro separati (29 novembre 2026)', () => {
  it('divide le due squadre di ogni Superquattro fra i giocatori e prende il rivale come Campione', () => {
    const database = leagueFromDatabase(ALLENATORI, 5, resolve)!
    // Dal 1° dicembre 2026 i Superquattro hanno un nome proprio: le coppie seguono gli id (332–333, …).
    expect(database.players[1].map((o) => o.name)).toEqual(['Damiano', 'Ceccio', 'Anime e Topi', 'Massmediologo'])
    expect(database.players[2].map((o) => o.name)).toEqual(['FedeAsc', 'Paradox', 'Daniele', 'Giorgia Falci'])
    expect(database.players[1][0].team).toEqual(ALLENATORI.find((t) => t.id === 332)!.squadra)
    expect(database.players[2][0].team).toEqual(ALLENATORI.find((t) => t.id === 333)!.squadra)
    expect(database.players[2][3].team).toEqual(ALLENATORI.find((t) => t.id === 339)!.squadra)
    expect(database.champion?.name).toBe('Rivale')
    // Lo starter scartato (Darklaw, id 5) arriva a uno stadio successivo al livello 89.
    expect(database.champion!.team[0].pokemonId).toBeGreaterThan(5)
    expect(getPokemon(database.champion!.team[0].pokemonId)).toBeDefined()
    expect(database.champion!.team.every((slot) => slot.pokemonId > 0)).toBe(true)
    expect(leagueFromDatabase(ALLENATORI, null, resolve)!.champion).toBeNull()
  })

  it('ogni giocatore affronta i propri Superquattro; il Campione è comune', () => {
    const database = leagueFromDatabase(ALLENATORI, 5, resolve)!
    const config: LeagueConfiguration = { version: 1, opponents: database.players[1], opponents2: database.players[2], champion: database.champion, championEnabled: true, defeat: 'restart', betweenBattleItems: true }
    expect(leagueConfigurationProblems(config)).toEqual([])
    expect(leagueOpponents(config, 1)[0].team).not.toEqual(leagueOpponents(config, 2)[0].team)
    expect(leagueOpponents(config, 2)).toHaveLength(5)
    expect(leagueOpponents(config, 2)[4]).toBe(config.champion)
    const team = [creaIstanza(1, 80)!]
    const progress = { ...emptyLeagueProgress(), status: 'running' as const, runId: 'league-2-1' }
    const battle = makeLeagueBattle(config, progress, 2, team, () => 0)!
    expect(battle.squadraB?.map((p) => p.specieId)).toEqual(database.players[2][0].team.map((slot) => slot.pokemonId))
    expect(normalizeLeagueConfiguration(structuredClone(config))?.opponents2).toEqual(config.opponents2)
    expect(validatePortableLeague(structuredClone(config))).toBe(true)
  })

  it('una bozza con i Superquattro del giocatore 2 incompleti non può iniziare', () => {
    const database = leagueFromDatabase(ALLENATORI, null, resolve)!
    const config: LeagueConfiguration = { version: 1, opponents: database.players[1], opponents2: [...database.players[2].slice(0, 3), { name: '', team: [] }] as unknown as LeagueConfiguration['opponents'],
      champion: null, championEnabled: false, defeat: 'retry-stage', betweenBattleItems: true }
    expect(leagueConfigurationProblems(config)).toEqual(['Superquattro 4 del giocatore 2: indica nome e squadra.'])
  })

  // 5 dicembre 2026 (decisione dell'utente): Para si chiama Paradox anche in una Lega già salvata.
  it('rinomina Para in Paradox nelle configurazioni salvate', () => {
    const database = leagueFromDatabase(ALLENATORI, 5, resolve)!
    const saved = { version: 1, opponents: database.players[1], opponents2: database.players[2].map((o) => o.name === 'Paradox' ? { ...o, name: 'Para' } : o),
      champion: null, championEnabled: false, defeat: 'restart', betweenBattleItems: true }
    expect(normalizeLeagueConfiguration(saved)?.opponents2?.map((o) => o.name)).toContain('Paradox')
    expect(normalizeLeagueConfiguration({ ...saved, opponents2: saved.opponents2.map((o) => ({ ...o, team: [] })) })?.opponents2?.map((o) => o.name)).not.toContain('Para')
  })
})
