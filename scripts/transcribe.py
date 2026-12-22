# Расшифровка голосовых и кружков в текст.
# Можно прерывать и запускать снова: готовые записи пропускаются.
# python transcribe.py ПАПКА_ДАННЫХ [--kinds voice,round] [--ids 1,2,3] [--engine auto|faster|openai]
#                      [--model ИМЯ] [--device auto|cpu|cuda] [--lang ru] [--out voice.jsonl] [--max-sec 900] [--part 1/2]
# --part 1/2 берёт каждую вторую запись: так можно запустить два процесса на разные половины (каждый в свой --out).
import sys; sys.stdout.reconfigure(encoding="utf-8", errors="replace")
import argparse, json, os, subprocess, sys, tempfile, time

ap = argparse.ArgumentParser()
ap.add_argument('data'); ap.add_argument('--kinds', default='voice,round'); ap.add_argument('--ids', default='')
ap.add_argument('--engine', default='auto'); ap.add_argument('--model', default=''); ap.add_argument('--device', default='auto')
ap.add_argument('--lang', default='ru'); ap.add_argument('--out', default=''); ap.add_argument('--max-sec', type=int, default=900)
ap.add_argument('--part', default='')
a = ap.parse_args()
out = a.out or os.path.join(a.data, 'voice.jsonl')
M = json.load(open(os.path.join(a.data, 'messages.json'), encoding='utf-8'))
ids = {int(x) for x in a.ids.split(',') if x.strip()}
kinds = set(a.kinds.split(','))
todo = [m for m in M if m.get('file') and (m['id'] in ids if ids else m.get('kind') in kinds)]
if a.part:
    k, n = map(int, a.part.split('/')); todo = todo[k - 1::n]
done = set()
for f in {out, os.path.join(a.data, 'voice.jsonl')}:
    if os.path.exists(f):
        for l in open(f, encoding='utf-8'):
            try: done.add(json.loads(l)['id'])
            except Exception: pass
todo = [m for m in todo if m['id'] not in done]
total = sum(min(m.get('sec') or 60, a.max_sec) for m in todo)
print(f'записей {len(todo)}, звука ~{round(total / 60)} мин', flush=True)
if not todo: sys.exit(0)

def cuda():
    try:
        import torch; return torch.cuda.is_available()
    except Exception: return False

dev = ('cuda' if cuda() else 'cpu') if a.device == 'auto' else a.device
eng = a.engine
if eng == 'auto':
    try: import faster_whisper; eng = 'faster'
    except ImportError: eng = 'openai'
if eng == 'faster':
    from faster_whisper import WhisperModel
    load = lambda local: WhisperModel(a.model or 'large-v3-turbo', device=dev, compute_type='float16' if dev == 'cuda' else 'int8',
                                      cpu_threads=max(1, (os.cpu_count() or 4) - 2), local_files_only=local)
    try: model = load(True)   # модель уже скачана: интернет не нужен (в Codex он закрыт)
    except Exception: model = load(False)
    def run(wav):
        import wave, numpy as np  # WAV читается напрямую: встроенное чтение faster-whisper ломается на новых версиях PyAV
        with wave.open(wav, 'rb') as f: pcm = np.frombuffer(f.readframes(f.getnframes()), np.int16).astype(np.float32) / 32768
        segs, _ = model.transcribe(pcm, language=a.lang, vad_filter=True, condition_on_previous_text=False)
        return ' '.join(t for t in (s.text.strip() for s in segs) if t)
else:
    import whisper
    model = whisper.load_model(a.model or 'turbo', device=dev)
    def run(wav):
        r = model.transcribe(wav, language=a.lang, fp16=(dev == 'cuda'), condition_on_previous_text=False)
        return r['text'].strip()
print('движок', eng, a.model or '(по умолчанию)', 'на', dev, flush=True)

t0 = time.time(); spent = 0
for i, m in enumerate(todo):
    wav = os.path.join(tempfile.gettempdir(), f'tr{m["id"]}.wav')
    try:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', m['file'], '-t', str(a.max_sec), '-vn', '-ac', '1', '-ar', '16000', wav], check=True)
        text = run(wav)
    except Exception as e:
        print('ошибка', m['id'], str(e)[:200], flush=True); continue
    finally:
        if os.path.exists(wav): os.remove(wav)
    with open(out, 'a', encoding='utf-8') as f:
        f.write(json.dumps({'id': m['id'], 'text': text}, ensure_ascii=False) + '\n')
    spent += min(m.get('sec') or 60, a.max_sec); el = time.time() - t0
    left = (total - spent) * el / max(spent, 1)
    print(f'{i + 1}/{len(todo)} #{m["id"]} {m.get("sec", "?")}с; осталось ~{round(left / 60)} мин', flush=True)
