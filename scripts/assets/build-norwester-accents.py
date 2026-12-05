#!/usr/bin/env python3
"""Norwester con le lettere accentate (5 dicembre 2026).

    python3 scripts/assets/build-norwester-accents.py

Norwester (Jamie Wilson, SIL OFL 1.1) ha soltanto 98 glifi: niente lettere accentate, né «», né ·. Il gioco è in
italiano, quindi «Oscurità» o «città» uscivano con la lettera accentata in un altro carattere. Lo script ricostruisce
il font con:

- le lettere accentate (maiuscole e maiuscoletti, À–Ü e Ñ) disegnate con la lettera di Norwester e l'accento di
  Oswald 600 (anch'esso SIL OFL 1.1), centrato sulla lettera;
- «» da Oswald e · dal punto di Norwester.

Sorgenti in `data-source/fonts/` (`norwester-original.woff2`, `oswald-latin-600-normal.woff2` dal pacchetto npm
`@fontsource/oswald`). Il risultato sostituisce `public/ui/studio/fonts/norwester.woff2`. Per la licenza OFL il font
modificato resta sotto OFL e mantiene il nome Norwester solo come famiglia interna del gioco («Arkamon Norwester»).
"""
import pathlib
from fontTools.ttLib import TTFont
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

ROOT = pathlib.Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'data-source/fonts/norwester-original.woff2'
ACCENTS = ROOT / 'data-source/fonts/oswald-latin-600-normal.woff2'
TARGET = ROOT / 'public/ui/studio/fonts/norwester.woff2'

CAP, SMALL = 800, 700      # altezza delle maiuscole e dei maiuscoletti di Norwester
GAP = 55                   # spazio fra la lettera e l'accento
ACCENT_SCALE = 1.0

# lettera accentata -> (lettera base, accento di Oswald)
MARKS = {'`': 'grave', '´': 'acute', '^': 'circumflex', '¨': 'dieresis', '~': 'tilde'}
LETTERS = {
    'À': ('A', '`'), 'Á': ('A', '´'), 'Â': ('A', '^'), 'Ä': ('A', '¨'), 'Ã': ('A', '~'),
    'È': ('E', '`'), 'É': ('E', '´'), 'Ê': ('E', '^'), 'Ë': ('E', '¨'),
    'Ì': ('I', '`'), 'Í': ('I', '´'), 'Î': ('I', '^'), 'Ï': ('I', '¨'),
    'Ò': ('O', '`'), 'Ó': ('O', '´'), 'Ô': ('O', '^'), 'Ö': ('O', '¨'), 'Õ': ('O', '~'),
    'Ù': ('U', '`'), 'Ú': ('U', '´'), 'Û': ('U', '^'), 'Ü': ('U', '¨'),
    'Ñ': ('N', '~'),
}
LETTERS.update({k.lower(): (v[0].lower(), v[1]) for k, v in list(LETTERS.items())})

norwester = TTFont(SOURCE)
oswald = TTFont(ACCENTS)
n_cmap, o_cmap = norwester.getBestCmap(), oswald.getBestCmap()
n_glyphs, o_glyphs = norwester.getGlyphSet(), oswald.getGlyphSet()
n_metrics = norwester['hmtx'].metrics


def bounds(glyphs, name):
    pen = BoundsPen(glyphs)
    glyphs[name].draw(pen)
    return pen.bounds


charstrings, metrics, cmap = {}, {}, {}
order = list(norwester.getGlyphOrder())
for name in order:
    pen = T2CharStringPen(n_metrics[name][0], n_glyphs)
    n_glyphs[name].draw(pen)
    charstrings[name] = pen.getCharString()
    metrics[name] = n_metrics[name]
cmap.update(n_cmap)


def add_glyph(name, unicode, width, draw):
    pen = T2CharStringPen(width, n_glyphs)
    draw(pen)
    charstrings[name] = pen.getCharString()
    order.append(name)
    metrics[name] = (width, 0)
    cmap[unicode] = name


for letter, (base_char, mark_char) in LETTERS.items():
    base = n_cmap[ord(base_char)]
    mark = o_cmap[ord(mark_char)]
    width = n_metrics[base][0]
    bx0, _, bx1, _ = bounds(n_glyphs, base)
    mx0, my0, mx1, my1 = bounds(o_glyphs, mark)
    height = CAP if base_char.isupper() else SMALL
    scale = ACCENT_SCALE if base_char.isupper() else ACCENT_SCALE * 0.92
    dx = (bx0 + bx1) / 2 - (mx0 + mx1) / 2 * scale
    dy = height + GAP - my0 * scale

    def draw(pen, base=base, mark=mark, scale=scale, dx=dx, dy=dy):
        n_glyphs[base].draw(pen)
        o_glyphs[mark].draw(TransformPen(pen, (scale, 0, 0, scale, dx, dy)))

    add_glyph(f'{base_char}{MARKS[mark_char]}' if base_char.isupper() else f'{base_char}{MARKS[mark_char]}.sc', ord(letter), width, draw)

# «» da Oswald, alla stessa scala delle maiuscole; · dal punto di Norwester, a metà altezza.
cap_scale = CAP / 810
for char, name in (('«', 'guillemotleft'), ('»', 'guillemotright')):
    glyph = o_cmap[ord(char)]
    width = round(oswald['hmtx'].metrics[glyph][0] * cap_scale)
    add_glyph(name, ord(char), width, lambda pen, glyph=glyph: o_glyphs[glyph].draw(TransformPen(pen, (cap_scale, 0, 0, cap_scale, 0, 0))))
period = n_cmap[ord('.')]
_, py0, _, py1 = bounds(n_glyphs, period)
add_glyph('periodcentered', 0xB7, n_metrics[period][0],
          lambda pen: n_glyphs[period].draw(TransformPen(pen, (1, 0, 0, 1, 0, CAP / 2 - (py0 + py1) / 2))))

builder = FontBuilder(norwester['head'].unitsPerEm, isTTF=False)
builder.setupGlyphOrder(order)
builder.setupCharacterMap(cmap)
names = {'familyName': 'Arkamon Norwester', 'styleName': 'Regular',
         'copyright': 'Copyright (c) October 14, 2013 Jamie Wilson (jamiewilson.io). Accents from Oswald (c) The Oswald Project Authors. SIL Open Font License 1.1.'}
builder.setupNameTable(names)
builder.setupCFF('ArkamonNorwester-Regular', {'FullName': 'Arkamon Norwester'}, charstrings, {})
builder.setupHorizontalMetrics(metrics)
builder.setupHorizontalHeader(ascent=norwester['hhea'].ascent, descent=norwester['hhea'].descent)
os2 = norwester['OS/2']
builder.setupOS2(sTypoAscender=os2.sTypoAscender, sTypoDescender=os2.sTypoDescender, sTypoLineGap=os2.sTypoLineGap,
                 usWinAscent=os2.usWinAscent, usWinDescent=os2.usWinDescent)
builder.setupPost()
if 'GPOS' in norwester: builder.font['GPOS'] = norwester['GPOS']
builder.font.flavor = 'woff2'
builder.save(TARGET)
print(f'{TARGET.relative_to(ROOT)}: {len(order)} glifi ({len(order) - len(norwester.getGlyphOrder())} nuovi), {TARGET.stat().st_size} byte')
