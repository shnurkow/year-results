# Обзорные листы: много миниатюр на одной картинке, под каждой номер сообщения, дата, время и автор.
# python sheets.py ПАПКА_ДАННЫХ ПАПКА_ЛИСТОВ [--from 2026-03-01] [--to 2026-03-31] [--ids файл.json] [--mark файл.json]
#                  [--kinds photo] [--cols 6] [--rows 5]
# --ids: показать только эти номера (список чисел, want.json, curate.json или пары.json из dups.py); --mark: зелёная плашка у уже выбранных.
# --kinds photo,video,round: для видео и кружков берётся кадр из первой трети.
import sys; sys.stdout.reconfigure(encoding="utf-8", errors="replace")
import argparse, json, os, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFont, ImageOps

ap = argparse.ArgumentParser()
ap.add_argument('data'); ap.add_argument('out'); ap.add_argument('--from', dest='a', default='0'); ap.add_argument('--to', dest='b', default='9')
ap.add_argument('--ids', default=''); ap.add_argument('--mark', default=''); ap.add_argument('--kinds', default='photo')
ap.add_argument('--cols', type=int, default=6); ap.add_argument('--rows', type=int, default=5)
a = ap.parse_args()
def ids_of(f):
    x = json.load(open(f, encoding='utf-8'))
    if isinstance(x, dict): x = (x.get('gallery') or []) + (x.get('videos') or []) + list(x.get('storyVoices') or {})  # curate.json
    return {int(j) for i in x for j in ([i['id']] if isinstance(i, dict) else i[:2] if isinstance(i, list) else [i])}
M = json.load(open(os.path.join(a.data, 'messages.json'), encoding='utf-8'))
only = ids_of(a.ids) if a.ids else None; mark = ids_of(a.mark) if a.mark else set()
kinds = set(a.kinds.split(','))
L = [m for m in M if m.get('kind') in kinds and m.get('file') and a.a <= m['t'][:10] <= a.b + 'z' and (only is None or m['id'] in only)]
os.makedirs(a.out, exist_ok=True)
W, H = 300, 300
try: F = ImageFont.truetype('arialbd.ttf', 19)
except OSError:
    try: F = ImageFont.truetype('DejaVuSans-Bold.ttf', 19)
    except OSError: F = ImageFont.load_default()
def thumb(m):
    f = m['file']
    try:
        if m['kind'] != 'photo':
            fr = os.path.join(tempfile.gettempdir(), f'sh{m["id"]}.jpg')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(round((m.get('sec') or 3) / 3, 1)), '-i', f, '-frames:v', '1', '-vf', 'scale=400:-2', fr], check=True)
            p = Image.open(fr).convert('RGB'); os.remove(fr)
        else:
            p = ImageOps.exif_transpose(Image.open(f)).convert('RGB')
        p.thumbnail((W - 6, H - 6)); return p
    except Exception:
        return Image.new('RGB', (W - 6, H - 6), 'gray')
N = a.cols * a.rows
def sheet(k):
    part = L[k * N:(k + 1) * N]; im = Image.new('RGB', (min(len(part), a.cols) * W, -(-len(part) // a.cols) * (H + 30)), 'white'); d = ImageDraw.Draw(im)
    for j, m in enumerate(part):
        X, Y = (j % a.cols) * W, (j // a.cols) * (H + 30); p = thumb(m)
        im.paste(p, (X + (W - p.width) // 2, Y + (H - p.height) // 2))
        lab = f"{m['id']} {m['t'][5:10]} {m['t'][11:16]} {m.get('from') or m.get('who', '')}{' fwd' if m.get('fwd') else ''}{' ' + m['kind'] if m['kind'] != 'photo' else ''}"
        d.rectangle([X, Y + H, X + W - 4, Y + H + 28], fill='#2E8B57' if m['id'] in mark else '#222')
        d.text((X + 6, Y + H + 4), lab, fill='white', font=F)
    f = os.path.join(a.out, f's{k + 1:02d}.jpg'); im.save(f, quality=80); return f
with ThreadPoolExecutor(4) as ex: files = list(ex.map(sheet, range((len(L) + N - 1) // N)))
print(len(L), 'кадров,', len(files), 'листов в', a.out)
