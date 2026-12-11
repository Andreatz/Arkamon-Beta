#!/usr/bin/env python3
"""Assegna un VFX a sprite sheet a ogni mossa senza un effetto proprio (11 dicembre 2026, richiesta dell'utente).

Le mosse 1–276 hanno ciascuna il loro sprite sheet (`move-vfx-assignments.json`). Le mosse aggiunte con le
specie 111–206 (dal 277 in poi) usavano ancora le vecchie ricette con immagini statiche animate in CSS e la scia
SVG. Questo script riusa per ognuna lo sprite sheet di una mossa esistente:

- mosse di stato: stesso effetto (Paralisi, Sonno, Cura…), preferendo lo stesso tipo;
- mosse di danno: stesso tipo, potenza simile (danno medio al livello 50) e parole del nome affini
  (fuoco, onda, zanna, vortice…), distribuendo i riusi in modo uniforme.

Uso: python3 scripts/vfx/assign-reused-vfx.py  →  scrive src/data/move-vfx-reuse.json
Le statistiche di stato arrivano dalla legenda del Database (`statusMoveRules.json`), come nel gioco.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MOVES = json.loads((ROOT / 'src/data/mosse.json').read_text())
ASSIGN = json.loads((ROOT / 'src/data/move-vfx-assignments.json').read_text())['moves']
RULES = json.loads((ROOT / 'src/data/statusMoveRules.json').read_text())

# Effetto delle mosse Status come lo risolve il gioco (resolveStatusMove): regola della mossa → effetto.
RULE_EFFECT = {key: rule.get('effetto') for key, rule in RULES['regole'].items()}

GROUPS = {
    'fuoco': r'fuoc|fiamm|brac|lava|incend|arden|rovent|bollent|combust|sol[ae]|fiera|vamp|cener|tizzon|pir',
    'acqua': r'acqu|onda|mare|tsunami|idro|piogg|gocc|boll|ghiacc|gel|neve|boreal|cristall|alluvion|palud|nebbi',
    'elettro': r'fulmin|tuon|scaric|volt|elettr|galvan|ion|static|lamp|circuit|magnet|bullon|plasm',
    'vento': r'vent|brezz|tempest|vortic|tornad|turbin|bora|soffi|uragan|ciclon|raffic',
    'terra': r'sabbi|rocc|granit|terr|sism|trem|crepacc|tetton|pietr|mineral|cataclism|frana|valang|adamant|placc',
    'erba': r'fogli|fior|poll|spin|radic|giungl|ligne|erb|bosc|germogl|lian|semi|autunn|sboccia|ronzio',
    'ombra': r'ombr|nott|oscur|tenebr|demon|abiss|cup|morte|mori|spettr|incub|maledi',
    'mente': r'ment|psi|neur|cogni|ipno|specch|illusion|vision|prism|encefal|gangli|xeno|eco|radar',
    'veleno': r'tossic|acid|velen|gas|nub|esalaz|corros|iniezion|svapo',
    'morso': r'zann|mors|becc|corn|incornat|ghign',
    'artiglio': r'artigl|graff|falcat|lam|tagl|squarc',
    'colpo': r'pugn|sberl|spallat|caric|balz|calci|colp|impatt|pres|stritol|mani|pass|imbosc|contraccolp|bunker|carapac|pelo',
    'raggio': r'ragg|impuls|pulsar|laser|luc|lumin|bagliore|epifan|radios|lucent|scintill',
    'esplosione': r'esplos|deton|cataclism|eruzion|giudizio|furia|bomba',
}


def groups(name: str) -> set[str]:
    low = name.lower()
    return {key for key, pattern in GROUPS.items() if re.search(pattern, low)}


def power(move: dict) -> float:
    dice = move.get('dadiPerLivello', {}).get('50') or 0
    inc = move.get('incrementoPerLivello', {}).get('50') or 0
    return dice * 3.5 + inc


def effect_of(move: dict) -> str | None:
    """Stessa lettura di resolveStatusMove: solo le mosse Status hanno un effetto, dato dalla loro regola."""
    if not move.get('soloStato') or not move.get('regolaStato'):
        return None
    return RULE_EFFECT.get(move['regolaStato'])


def main() -> None:
    by_id = {move['id']: move for move in MOVES}
    sources = []
    for entry in ASSIGN:
        move = by_id.get(entry['gameMoveId'] or entry['sourceMoveId'])
        if not move or not entry['assetId']:
            continue
        sources.append({
            'assetId': entry['assetId'], 'sourceMoveId': entry['sourceMoveId'], 'name': entry['name'],
            'element': entry['element'], 'tier': entry['tier'], 'effect': effect_of(move),
            'groups': groups(entry['name']), 'power': power(move),
        })
    damage_powers = sorted(s['power'] for s in sources if not s['effect'])
    def tier_of(value: float) -> str:
        rank = sum(1 for p in damage_powers if p <= value) / max(1, len(damage_powers))
        return 'light' if rank < 0.38 else 'medium' if rank < 0.72 else 'heavy'

    assigned_ids = {entry['gameMoveId'] or entry['sourceMoveId'] for entry in ASSIGN if entry['assetId'] and by_id.get(entry['gameMoveId'] or entry['sourceMoveId'], {}).get('nome', '').strip().lower() == entry['name'].strip().lower()}
    usage: dict[str, int] = {}
    result = []
    for move in sorted(MOVES, key=lambda m: m['id']):
        if move['id'] in assigned_ids:
            continue
        effect = effect_of(move)
        name_groups = groups(move['nome'])
        tier = None if effect else tier_of(power(move))
        best = None
        for source in sources:
            if (source['effect'] or None) != (effect or None):
                continue
            score = 0.0
            score += 4 if source['element'] == move['tipo'] else 0
            score += 3 * len(name_groups & source['groups'])
            if tier:
                score += 2 if source['tier'] == tier else (0.5 if {source['tier'], tier} != {'light', 'heavy'} else -1)
            score -= 1.6 * usage.get(source['assetId'], 0)
            if best is None or score > best[0] or (score == best[0] and source['sourceMoveId'] < best[1]['sourceMoveId']):
                best = (score, source)
        if best is None:
            raise SystemExit(f"Nessun VFX per la mossa {move['id']} {move['nome']} ({effect})")
        source = best[1]
        usage[source['assetId']] = usage.get(source['assetId'], 0) + 1
        result.append({
            'gameMoveId': move['id'], 'name': move['nome'], 'element': move['tipo'],
            'assetId': source['assetId'], 'reusedFrom': f"{source['sourceMoveId']} {source['name']}",
            'reason': 'stesso effetto di stato' if effect else f"tipo {source['element']}, potenza {source['tier']}"
                      + (f", parole {', '.join(sorted(name_groups & source['groups']))}" if name_groups & source['groups'] else ''),
        })
    out = {
        '_descrizione': "VFX riusati per le mosse senza sprite sheet proprio (11 dicembre 2026). Generato da scripts/vfx/assign-reused-vfx.py: non modificare a mano.",
        'moves': result,
    }
    (ROOT / 'src/data/move-vfx-reuse.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n')
    print(f"{len(result)} mosse con VFX riusato; sprite sheet usati {len(usage)}, riuso massimo {max(usage.values())}")


if __name__ == '__main__':
    main()
