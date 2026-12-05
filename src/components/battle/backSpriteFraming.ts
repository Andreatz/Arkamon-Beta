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
/** Prima del 4 dicembre 2026 lo sprite era 1,6 volte la finestra e saliva del 5% oltre il bordo superiore. */
const PREVIOUS_SCALE = 1.6
const PREVIOUS_LIFT = 0.05
/** Parte dello sprite che resta in vista: l'inquadratura a mezzobusto non cambia. */
const VISIBLE_SHARE = (1 + PREVIOUS_LIFT) / PREVIOUS_SCALE
/** 4 dicembre 2026 (richiesta dell'utente): gli Arkamon dei giocatori sono il 30% più piccoli. */
export const BACK_SPRITE_BUST_SCALE = PREVIOUS_SCALE * 0.7
/** Il 4 dicembre lo sprite rimpicciolito partiva dal 26,5% della finestra: si vedeva quasi solo la testa. */
export const PREVIOUS_BUST_LIFT = VISIBLE_SHARE * BACK_SPRITE_BUST_SCALE - 1
/**
 * Quota del rettangolo di cui lo sprite sale oltre il bordo superiore della finestra (negativa: parte più in basso).
 * 5 dicembre 2026 (richiesta dell'utente): l'inquadratura sale, la testa sta poco sotto il bordo superiore della
 * finestra e si vede anche buona parte del corpo (circa l'87% dello sprite invece del 66%).
 */
export const BACK_SPRITE_BUST_LIFT = -0.03

export const backSpriteBustStyle: CSSProperties = {
  position: 'absolute',
  left: '50%',
  top: `${(-BACK_SPRITE_BUST_LIFT * 100).toFixed(2)}%`,
  height: `${(BACK_SPRITE_BUST_SCALE * 100).toFixed(2)}%`,
  width: 'auto',
  aspectRatio: '1 / 1',
  transform: 'translateX(-50%)',
}
