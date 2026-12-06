import type { TipoPokemon } from '@/types'

/** Audit fase 6: battute del Professore nel Laboratorio (solo presentazione). */
export type ProfessorMoment =
  | { kind: 'intro' }
  | { kind: 'hover'; name: string; type: TipoPokemon; taken: boolean }
  | { kind: 'chosen'; player: string; name: string }
  | { kind: 'done' }

const TYPE_HINT: Partial<Record<TipoPokemon, string>> = {
  Normale: 'non ha debolezze di tipo: un compagno affidabile per iniziare.',
  Oscurità: 'colpisce forte i tipi Psico, ma teme le loro mosse.',
  Psico: 'colpisce forte i tipi Oscurità, ma teme le loro mosse.',
}

const PERSONALITY: Record<string, string> = {
  Vyrath: 'Il coraggioso Vyrath',
  Darklaw: 'L’oscuro Darklaw',
  Felyss: 'Il misterioso Felyss',
}

export function professorLine(moment: ProfessorMoment): string {
  switch (moment.kind) {
    case 'intro':
      return 'Scegli con cura il tuo compagno d’avventura! Vyrath, Darklaw o Felyss?'
    case 'hover': {
      if (moment.taken) return `${moment.name} ha già un allenatore. Guarda le altre capsule!`
      const who = PERSONALITY[moment.name] ?? moment.name
      return `${who}, tipo ${moment.type}: ${TYPE_HINT[moment.type] ?? 'un ottimo compagno di viaggio.'}`
    }
    case 'chosen':
      return `Ottima scelta, ${moment.player}! ${moment.name} ti seguirà in tutta Italia.`
    case 'done':
      return 'Perfetto! L’ultima capsula resta al Rivale. Ora mettete alla prova i vostri compagni: sfidatevi!'
  }
}

/**
 * Prof. Arkamon nel laboratorio di Pordenone (5 dicembre 2026, richiesta dell'utente; testi dal documento
 * INTERAZIONI, sezione PORDENONE, con i nomi dei giocatori al posto di Melia e Maggi).
 */
export type LabSpeaker = 'prof' | 'poggio' | 'narratore'
export interface LabLine { speaker: LabSpeaker; text: string; typeChart?: boolean }

export const LAB_SPEAKERS: Record<LabSpeaker, { name: string; portrait?: string }> = {
  prof: { name: 'Prof. Arkamon', portrait: 'npc-prof-arkamon' },
  poggio: { name: 'Poggio', portrait: 'trainer-poggio' },
  narratore: { name: 'Laboratorio' },
}

export function professorIntro(g1: string, g2: string): LabLine[] {
  return [
    { speaker: 'narratore', text: `${g1} e ${g2} entrano nel laboratorio: il Prof. Arkamon è davanti a un tavolo su cui poggiano tre capsule speciali. Poco distante, appoggiato al muro con le braccia conserte, c’è Poggio, l’altro assistente del laboratorio.` },
    { speaker: 'prof', text: `Eccovi finalmente! ${g1}, ${g2}, Poggio… in questi mesi avete lavorato duramente come miei assistenti, tra analisi, scartoffie e notti in bianco. Mi fido ciecamente di voi, ed è per questo che ho aspettato di trovare tutti e tre questi Arkamon rari e unici prima di fare questo passo: voglio affidarli proprio a voi.` },
    { speaker: 'prof', text: 'Prima di scegliere, un rapido ripasso. Gli Arkamon sono creature straordinarie, con caratteristiche e istinti unici, che collaborano con gli allenatori.' },
    { speaker: 'prof', text: 'Esistono 8 tipi di Arkamon: Fuoco, Elettro, Acqua, Erba, Oscurità, Psico, Terra e Normale. Ognuno ha i suoi punti di forza e le sue debolezze: eccoli.', typeChart: true },
    { speaker: 'prof', text: 'Le battaglie si svolgono a turni, scegliendo le mosse del proprio Arkamon. Ricordate: non esistono ospedali né centri medici, gli Arkamon recuperano le energie da soli al termine di ogni battaglia. E gli strumenti, come pozioni e potenziamenti, si usano soltanto durante la battaglia.' },
    { speaker: 'prof', text: `Detto questo… apro le tre capsule. ${g1}, ${g2}: scegliete per primi!` },
  ]
}

export function professorAfterChoice(g1: string, g2: string): LabLine[] {
  return [
    { speaker: 'narratore', text: 'Poggio sceglie per ultimo: prende con noncuranza la capsula rimasta, senza nemmeno ringraziare.' },
    { speaker: 'prof', text: 'Magnifico! Ora che ognuno ha il proprio compagno, volete provare subito i vostri nuovi Arkamon in una bella sfida?' },
    { speaker: 'poggio', text: '(Guarda l’orologio, poi vi rivolge un mezzo sorriso sprezzante) No, grazie Prof. Non ho tempo da perdere con le prove per principianti. Ho già quello che mi serve… ci si vede in giro.' },
    { speaker: 'narratore', text: 'Poggio si gira ed esce per primo dal laboratorio, chiudendosi la porta alle spalle: ha scelto per ultimo, ma è partito per primo.' },
    { speaker: 'prof', text: `(Scuote la testa sorridendo) Sempre il solito… Beh, non fateci caso! Forza ${g1} e ${g2}, fate una bella lotta tra di voi qui in laboratorio: è il modo migliore per prendere confidenza con i comandi!` },
  ]
}
