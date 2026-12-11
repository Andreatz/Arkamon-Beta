import type { CSSProperties } from 'react'
import { ambienceForImage, ambienceLayersForImage } from '@/data/localMapAmbience'
import { assetUrl } from '@/utils/assetUrl'
import { useGameMotionPreferences } from '@/settings/gamePreferences'
import './localMapAmbience.css'

/** Sagoma del gabbiano: due ali ad arco, vista dall'alto. */
function Gull() {
  return <svg viewBox="0 0 40 16" className="local-map-gull-wings"><path d="M1 9 Q10 0 20 9 Q30 0 39 9 Q30 4 20 13 Q10 4 1 9 Z" fill="currentColor" /></svg>
}

/**
 * Animazioni d'ambiente sopra la pittura della mappa locale: barche, fontane, nuvolette con la loro ombra,
 * gabbiani, fumo, lava che pulsa, cascate che scorrono e luci notturne (11 dicembre 2026).
 */
export function LocalMapAmbience({ image }: { mapId?: string; image: string }) {
  const ambience = ambienceForImage(image)
  const layers = ambienceLayersForImage(image)
  // Con il movimento ridotto restano solo i bagliori fermi: niente nuvole, gabbiani, fumo e zampilli.
  const { reducedMotion } = useGameMotionPreferences()
  if (!ambience && !layers) return null
  const source = `url("${assetUrl(image)}")`
  return <div className="local-map-ambience" data-still={reducedMotion || undefined} aria-hidden="true">
    {layers?.lava && <img className="local-map-lava" src={assetUrl(layers.lava)} alt="" draggable={false} />}
    {layers?.falls && <span className="local-map-falls" style={{ '--falls-mask': `url("${assetUrl(layers.falls)}")` } as CSSProperties} />}
    {layers?.lights?.map((light, index) => <img key={light} className={`local-map-lights${index ? ' is-late' : ''}`} src={assetUrl(light)} alt="" draggable={false} />)}
    {ambience?.boats.map((boat, index) => <span key={`b${index}`} className="local-map-boat" style={{
      left: `${boat.x - boat.w / 2}%`, top: `${boat.y - boat.h / 2}%`, width: `${boat.w}%`, height: `${boat.h}%`,
      backgroundImage: source,
      // Il ritaglio mostra la stessa porzione della pittura: dimensione del fondo pari all'immagine intera.
      backgroundSize: `${10000 / boat.w}% ${10000 / boat.h}%`,
      backgroundPosition: `${(boat.x - boat.w / 2) / (100 - boat.w) * 100}% ${(boat.y - boat.h / 2) / (100 - boat.h) * 100}%`,
      '--boat-delay': `${(index * 0.37) % 2.2}s`,
    } as CSSProperties} />)}
    {ambience?.fountains.map((fountain, index) => <span key={`f${index}`} className="local-map-fountain" style={{
      left: `${fountain.x}%`, top: `${fountain.y}%`, width: `${fountain.size}%`, '--fountain-delay': `${(index * 0.53) % 1.6}s`,
    } as CSSProperties}>
      <i className="local-map-fountain-ripple" /><i className="local-map-fountain-ripple is-late" />
      {fountain.jets !== false && Array.from({ length: 6 }, (_, drop) => <i key={drop} className="local-map-fountain-drop" style={{ '--drop': drop } as CSSProperties} />)}
    </span>)}
    {ambience?.smoke?.map((point, index) => <span key={`s${index}`} className="local-map-smoke" style={{
      left: `${point.x}%`, top: `${point.y}%`, width: `${point.size ?? 2}%`, '--smoke-delay': `${(index * 0.9) % 3}s`,
    } as CSSProperties}>
      {Array.from({ length: 4 }, (_, puff) => <i key={puff} style={{ '--puff': puff } as CSSProperties} />)}
    </span>)}
    {ambience?.gulls?.flatMap((zone, index) => [0, 1].map((gull) => <span key={`g${index}-${gull}`} className="local-map-gull-zone" style={{
      left: `${zone.x}%`, top: `${zone.y}%`, width: `${zone.w}%`, height: `${zone.h}%`,
      '--gull-delay': `${-(index * 5.3 + gull * 7.9)}s`, '--gull-duration': `${17 + gull * 5 + index * 2}s`, '--gull-lift': `${30 + gull * 35}%`,
      // Il gabbiano è largo circa il 2% della pittura, qualunque sia la zona.
      '--gull-size': `${(2 - gull * 0.4) / zone.w * 100}%`,
    } as CSSProperties}><span className="local-map-gull"><Gull /></span></span>))}
    {ambience?.clouds && [0, 1, 2].map((cloud) => <span key={`c${cloud}`} className="local-map-cloud" style={{
      top: `${8 + cloud * 29}%`, '--cloud-delay': `${-(cloud * 41 + 12)}s`, '--cloud-duration': `${120 + cloud * 26}s`, '--cloud-scale': `${1 - cloud * 0.16}`,
    } as CSSProperties}><i className="local-map-cloud-shadow" /><i className="local-map-cloud-puff" /></span>)}
  </div>
}
