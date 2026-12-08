/** Imported paintings awaiting an authored, reviewed node/road definition.
 * A picture is not a movement graph: registering it as playable would invent
 * connections and invalidate existing location progress. Keep it available as
 * source artwork without silently enabling a new route topology.
 */
// La prima mappa della Lega (Lega-1) è diventata la mappa della Lega di Roma l'8 dicembre 2026: nessuna pittura in attesa.
export const PENDING_LOCAL_MAP_ARTWORK: readonly { id: string; image: string }[] = []
