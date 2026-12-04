/** Imported paintings awaiting an authored, reviewed node/road definition.
 * A picture is not a movement graph: registering it as playable would invent
 * connections and invalidate existing location progress. Keep it available as
 * source artwork without silently enabling a new route topology.
 */
// Prima mappa della Lega (28 novembre 2026): un solo pallino dipinto e nessuna foto «Interazioni».
export const PENDING_LOCAL_MAP_ARTWORK: readonly { id: string; image: string }[] = [
  { id: 'Lega_1', image: '/maps/Lega-1.webp' },
]
