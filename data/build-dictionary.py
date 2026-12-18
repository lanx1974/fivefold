# Builds defs.json (definition + example for every answer word) from WordNet plus
# Fivefold's own example sentences and corrections in data/*.txt.
# Usage: python3 data/build-dictionary.py <wordnet-defs.json> <answers.json>
import json, sys, os
here = os.path.dirname(os.path.abspath(__file__))
defs, answers = json.load(open(sys.argv[1])), json.load(open(sys.argv[2]))
over = {}
for f in ['examples-1.txt', 'examples-2.txt', 'examples-3.txt', 'fixes.txt']:
    for line in open(os.path.join(here, f), encoding='utf-8'):
        p = line.rstrip('\n').split('|')
        if len(p) >= 2 and p[0]: over[p[0]] = p
out = {}
for w in answers:
    d = dict(defs.get(w, {}))   # a British spelling WordNet lacks takes its meaning from fixes.txt
    if w in over:
        p = over[w]; d['e'] = p[1]
        if len(p) >= 3 and p[2]:
            d['d'] = p[2]; d.pop('o', None); d.pop('l', None)   # corrected meaning: drop WordNet's other senses
        if len(p) >= 4 and p[3]: d['p'] = p[3]
    if d.get('o') == d['d']: d.pop('o')
    out[w] = d
missing = [w for w in answers if not out[w].get('e')]
assert not missing, missing
json.dump(out, open(os.path.join(here, '..', 'defs.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('defs.json:', len(out), 'words, all with definition and example')
