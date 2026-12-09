/**
 * Interazioni condivise completate dall'altro giocatore (9 dicembre 2026, richiesta dell'utente: il furto di Asso
 * deve valere per entrambi appena viene completato).
 *
 * Un'interazione condivisa si registra in `completedShared`. Le partite iniziate prima che un'interazione diventasse
 * condivisa (la Casa di Asso lo è dal 7 dicembre, revisione 11) l'hanno però registrata solo per chi l'aveva fatta, in
 * `completed1` o `completed2`: l'altro giocatore restava fermo ai requisiti successivi (Eddy e Paz al Mercato Nero).
 * Il catalogo delle interazioni registra qui gli id condivisi, così il completamento di uno dei due vale per entrambi.
 */
let sharedIds: ReadonlySet<string> = new Set()

export function registerSharedInteractions(definitions: Iterable<{ id: string; scope: string }>): void {
  const next = new Set<string>()
  for (const definition of definitions) if (definition.scope === 'shared') next.add(definition.id)
  sharedIds = next
}

export function isSharedInteraction(id: string): boolean {
  return sharedIds.has(id)
}
