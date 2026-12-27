# python3 tools/corpus.py body.txt docs/act.json    body.txt is "page|line" text of the Act without margin notes
import json, re, sys
L = [l.split('|', 1) for l in open(sys.argv[1]).read().split('\n') if '|' in l]
start = next(i for i, (p, t) in enumerate(L) if t.startswith('1. (1) This Act')); out = []; n = 0; sched = False
skip = re.compile(r'GAZETTE OF INDIA|^\[?P ?ART|^CHAPTER|^_+$|^S ?\. ?\d+\]|^SEC\. ?\d+\]|EXTRAORDINARY')
for p, t in L[start:]:
    t = t.strip()
    if re.match(r'^THE SCHEDULE|^\[See section 33', t): sched = True
    if sched: continue
    if skip.search(t) or (len(t) < 40 and t.isupper()): continue
    m = re.match(r'^(\d{1,2})\. ', t)
    if m and int(m[1]) == n + 1: n += 1; out.append({'n': n, 'text': ''})
    out[-1]['text'] += t + ' '
for s in out: s['text'] = re.sub(r'\s+', ' ', re.sub(r'(\w)- (\w)', r'\1-\2', s['text'])).strip()
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False, indent=0)
print(len(out), 'sections', sum(len(s['text'].split()) for s in out), 'words'); print([(s['n'], len(s['text'].split())) for s in out])
