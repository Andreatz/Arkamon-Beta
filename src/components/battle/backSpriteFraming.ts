import type { CSSProperties } from 'react'

/**
 * Inquadratura a mezzobusto dello sprite di spalle.
 *
 * Il rettangolo «playerSprite» del layout è la finestra visibile, appoggiata
 * all'angolo in basso a sinistra della scena. Lo sprite dentro è più grande della
 * finestra e allineato in alto: testa e busto restano visibili, mentre il resto del
 * corpo esce dal bordo inferiore e sinistro e viene tagliato dalla scena
 * (`overflow: hidden`). Così il rettangolo resta dentro lo schermo e gli editor di
 * layout non devono gestire coordinate fuori scena.
 */
export const BACK_SPRITE_BUST_SCALE = 1.6
/** Quota del rettangolo di cui lo sprite sale oltre il bordo superiore della finestra. */
export const BACK_SPRITE_BUST_LIFT = 0.05

export const backSpriteBustStyle: CSSProperties = {
  position: 'absolute',
  left: '50%',
  top: `${-BACK_SPRITE_BUST_LIFT * 100}%`,
  height: `${BACK_SPRITE_BUST_SCALE * 100}%`,
  width: 'auto',
  aspectRatio: '1 / 1',
  transform: 'translateX(-50%)',
}
