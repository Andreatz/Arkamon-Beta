"""Ridistribuzione di cespugli e allenatori (8 dicembre 2026, richiesta dell'utente).

«Vicino agli ingressi vanno messi i cespugli per le catture e poi, man mano che ti avvicini alle uscite, gli allenatori
in ordine crescente di difficoltà. Anche nelle città: vicino agli ingressi gli allenatori più scarsi, verso le uscite
quelli più forti.»

Per ogni mappa si prendono i pallini occupati da cespugli e allenatori «spostabili», si ordinano per distanza (numero di
passi sulla rete dei pallini) dall'ingresso del documento (`entry` di LOCAL_MAP_ACCESS, oppure lo `startNode`), e si
riassegnano: prima i cespugli (A, B, C…), poi gli allenatori dal più debole al più forte. Il resto (oggetti, negozi,
personaggi, palestre) resta dov'è.

Restano fermi gli allenatori legati al loro pallino: capipalestra, rivale, Team Towers e altri allenatori PVP, chi ha
requisiti o un'altra interazione della storia sullo stesso pallino (Eleonora e i volantini, Fausto), e Antonino, che
sbarra la strada dei cantieri di Piacenza. Restano fuori i luoghi della storia: Pordenone, il Nascondiglio, la Lega e i
luoghi leggendari.
"""
import collections, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parents[3]
SKIP_MAPS = {'Pordenone', 'Nascondiglio_Team_Towers', 'Lega_Roma', 'Lega_2'}
FIXED_TRAINERS = {208}  # Antonino: «Qui non si passa! La strada è chiusa…» (cantieri di Piacenza)
TRAINER_KEYS = {'p', 'k', 'tid', 'slug', 'title', 'npc', 'text', 'outcome', 'coins'}
BUSH_KEYS = {'p', 'k', 'slug', 'title', 'bush'}


def _network(map_id):
    """Pallini (numero della foto → id), strade e pallino d'inizio della mappa locale."""
    text = (ROOT / 'src/data/localMaps' / f'{map_id}.ts').read_text()
    start = re.search(r"startNode: '([^']+)'", text).group(1)
    def field(name):
        source = re.search(name + r":\s*((?:'[^']*'\s*\+?\s*)+)", text).group(1)
        return ''.join(re.findall(r"'([^']*)'", source))
    labels = {}
    for entry in field('nodes').split('|'):
        parts = entry.split(',')
        labels[int(parts[3]) if len(parts) > 3 and parts[3] else int(parts[0])] = 'n' + parts[0]
    edges = collections.defaultdict(set)
    for entry in field('roads').split('|'):
        a, b = entry.split(',')[:2]
        edges['n' + a].add('n' + b); edges['n' + b].add('n' + a)
    return labels, edges, start


def _entries_of_access():
    """Pallini d'ingresso (numeri della foto) per mappa, dal documento (`entry: true` di LOCAL_MAP_ACCESS)."""
    text = (ROOT / 'src/data/localMapExits.ts').read_text()
    out = {}
    for line in text.split('\n'):
        match = re.match(r"\s*(\w+): \[(.*)\],?\s*$", line)
        if not match: continue
        for access in re.finditer(r"a\('(\w+)', \[([\d, ]+)\](, true)?", match.group(2)):
            if access.group(3): out.setdefault(match.group(1), []).extend(int(x) for x in access.group(2).split(','))
    return out


def _distances(edges, sources):
    distance = {source: 0 for source in sources}
    queue = collections.deque(sources)
    while queue:
        current = queue.popleft()
        for other in edges[current]:
            if other not in distance:
                distance[other] = distance[current] + 1
                queue.append(other)
    return distance


def _difficulty(trainer):
    levels = [member['livello'] for member in trainer['squadra'] if member]
    return (max(levels, default=0), sum(levels), trainer['id'])


def plan(R):
    """Nuovi pallini: {(mappa, slug): (vecchio, nuovo)}. Non modifica R."""
    trainers = {t['id']: t for t in json.loads((ROOT / 'src/data/allenatori.json').read_text())}
    entries_of = _entries_of_access()
    moves = {}
    for map_id, entries in R.items():
        if map_id in SKIP_MAPS or map_id.startswith('Leggendario'): continue
        by_point = collections.defaultdict(list)
        for e in entries: by_point[e['p']].append(e)

        def movable(e):
            if e['k'] == 'bush': return set(e) <= BUSH_KEYS
            if e['k'] != 'trainer' or not set(e) <= TRAINER_KEYS or e['tid'] in FIXED_TRAINERS: return False
            if trainers.get(e['tid'], {}).get('tipo') != 'NPC': return False
            # Un'altra interazione della storia sullo stesso pallino (stesso personaggio, volantini) lo tiene fermo.
            return not any(o is not e and (o.get('npc') == e.get('npc') or o['k'] == 'flyer_start') for o in by_point[e['p']])

        candidates = [e for e in entries if e['k'] in ('bush', 'trainer') and movable(e)]
        if len(candidates) < 2: continue
        labels, edges, start = _network(map_id)
        sources = [labels[p] for p in entries_of.get(map_id, []) if p in labels] or [start]
        distance = _distances(edges, sources)
        far = lambda p: (distance.get(labels[p], 10_000), p)
        # A parità (cespugli fra loro, allenatori di pari forza) resta l'ordine di prima: meno spostamenti inutili.
        bushes = sorted((e for e in candidates if e['k'] == 'bush'), key=lambda e: far(e['p']))
        fighters = sorted((e for e in candidates if e['k'] == 'trainer'), key=lambda e: (_difficulty(trainers[e['tid']])[:2], far(e['p'])))
        slots = sorted((e['p'] for e in bushes + fighters), key=far)
        for e, p in zip(bushes + fighters, slots):
            moves[(map_id, e['slug'])] = (e['p'], p)
    return moves


def apply(R, NOTES):
    """Sposta le voci in R e annota i cambi nelle NOTES di ogni mappa."""
    moves = plan(R)
    changed = collections.defaultdict(list)
    for map_id, entries in R.items():
        for e in entries:
            move = moves.get((map_id, e['slug']))
            if not move or move[0] == move[1]: continue
            e['p'] = move[1]
            changed[map_id].append(f"{e.get('npc') or e['title']} {move[0]}→{move[1]}")
    for map_id, items in changed.items():
        NOTES.setdefault(map_id, []).append(
            '8 dicembre 2026 (richiesta dell’utente): cespugli vicino all’ingresso, poi gli allenatori dal più debole al più forte '
            'verso l’uscita. Spostati: ' + ', '.join(items) + '.')
    return moves
