# Ищет почти одинаковые кадры среди того, что идёт на страницу. Видео и кружки — только один и тот же файл дважды. Фото — похожие по картинке (разница до 12 из 64, это почти
# наверняка дубль) или отправленные подряд, до 10 минут (один момент: тот же кадр с другого ракурса, серия селфи).
# python dups.py ПАПКА_ДАННЫХ want.json пары.json   (want.json или просто список номеров)
# Пары нужно посмотреть глазами (sheets.py --ids пары.json) и решение записать в data/dups.json: {"номер_хуже": номер_лучше}.
import sys; sys.stdout.reconfigure(encoding="utf-8", errors="replace")
import json, os, sys
from datetime import datetime
from PIL import Image, ImageOps
d, wf, out = sys.argv[1:4]
M = {m['id']: m for m in json.load(open(os.path.join(d, 'messages.json'), encoding='utf-8'))}
ALL = [w['id'] if isinstance(w, dict) else int(w) for w in json.load(open(wf, encoding='utf-8'))]
W = [i for i in ALL if M.get(i, {}).get('kind') == 'photo' and M[i].get('file')]
def dh(f, n=8):
    im = ImageOps.exif_transpose(Image.open(f)).convert('L').resize((n + 1, n), Image.LANCZOS); p = list(im.tobytes())
    return sum(1 << i for i in range(n * n) if p[(i // n) * (n + 1) + i % n] > p[(i // n) * (n + 1) + i % n + 1])
H = {i: dh(M[i]['file']) for i in W}
T = {i: datetime.fromisoformat(M[i]['t']) for i in W}
res = []
for x in range(len(W)):
    for y in range(x + 1, len(W)):
        a, b = W[x], W[y]; dist = bin(H[a] ^ H[b]).count('1'); gap = abs((T[a] - T[b]).total_seconds())
        if dist <= 12 or gap <= 600: res.append([a, b, dist, int(gap)])
# видео и кружки: один и тот же файл (тот же размер и то же содержимое)
import hashlib
V = [i for i in ALL if M.get(i, {}).get('kind') in ('video', 'round') and M[i].get('file')]
size = {}
for i in V: size.setdefault(os.path.getsize(M[i]['file']), []).append(i)
same = {}
for g in size.values():
    if len(g) > 1:
        for i in g: same.setdefault(hashlib.md5(open(M[i]['file'], 'rb').read()).hexdigest(), []).append(i)
for g in same.values():
    for j in g[1:]: res.append([g[0], j, 0, int(abs((datetime.fromisoformat(M[g[0]]['t']) - datetime.fromisoformat(M[j]['t'])).total_seconds()))])
res.sort(key=lambda r: r[2])
json.dump(res, open(out, 'w')); print(len(W), 'фото,', len(V), 'видео и кружков; пар-кандидатов', len(res), '(похожих по картинке:', sum(r[2] <= 12 for r in res), ')')
