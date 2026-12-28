"""Check IDs, dependency graph and relative Markdown links without network access."""
from pathlib import Path
from graphlib import TopologicalSorter
import csv
import re

root = Path(__file__).resolve().parents[1]
with (root / 'docs/backlog/BOARD.csv').open(encoding='utf-8') as src:
    rows = list(csv.DictReader(src))
graph = {}
for row in rows:
    key = row['ID']
    if key in graph or not (root / row['Path']).is_file():
        raise ValueError(key)
    graph[key] = [] if row['DependsOn'] == '—' else row['DependsOn'].split(', ')
    if row['Status'] != 'Backlog':
        for artifact in ('PROMPT', 'TEST-CASES', 'REVIEW', 'IMPLEMENTATION-REPORT'):
            if not (root / row['Path']).with_name(artifact + '.md').is_file():
                raise ValueError((key, artifact))
order = list(TopologicalSorter(graph).static_order())
if set(order) != set(graph):
    raise ValueError(set(order) - set(graph))
epics = list((root / 'docs/backlog').glob('MVP-*/EP-*/EP-*.md'))
if len({p.stem for p in epics}) != len(epics) or len(epics) < 32:
    raise ValueError('Invalid epic inventory')
files = [root / 'README.md', root / 'AGENTS.md', *(root / 'docs').rglob('*.md')]
for doc in files:
    for link in re.findall(r'\]\(([^)]+)\)', doc.read_text(encoding='utf-8')):
        if not link.startswith(('https:', 'http:', '#')) and not (doc.parent / link.split('#')[0]).exists():
            raise ValueError((doc, link))
print(f'OK: {len(epics)} epics, {len(rows)} stories, acyclic graph, local links verified')
