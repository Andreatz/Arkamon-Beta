import { BATTLE_BG_DEFAULT, DEPOSIT_BG, getBackground } from '@/data/backgrounds'
import { assetUrl } from '@/utils/assetUrl'
import { gameArtUrl } from '@/ui-system/GameArt'
import type { PlayerUiScreen } from '../navigation'
import type { ReadySplashArtwork } from './SplashArtworkContext'
import { supportsSplashArtwork } from './splashArtwork'

/** Replace these paths with the backgrounds supplied by the artist. No UI is baked into them. */
export const REFERENCE_BACKGROUNDS: Partial<Record<PlayerUiScreen, string>> = {
  partita: '/backgrounds/Venezia.webp',
  squadra: '/backgrounds/Percorso_1.webp',
  deposito: '/backgrounds/deposito.png',
  arkadex: '/backgrounds/Percorso_4.webp',
  analisi: '/backgrounds/Percorso_1.webp',
  borsa: '/backgrounds/deposito.png',
  negozio: '/backgrounds/Venezia.webp',
}
export function referenceScreenBackground(screen: PlayerUiScreen, location: string, splash?: ReadySplashArtwork | null): string {
  if (supportsSplashArtwork(screen) && splash) return splash.src
  // Fase U3: la bottega del lotto 1 fa da sfondo al Negozio, quando c'è.
  if (screen === 'negozio') { const shop = gameArtUrl('shop-background'); if (shop) return shop }
  const source = REFERENCE_BACKGROUNDS[screen]
  return source ? assetUrl(source) : getBackground(location) ?? (screen === 'deposito' ? DEPOSIT_BG : BATTLE_BG_DEFAULT)
}
