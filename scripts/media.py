# Сжимает выбранные фото, голосовые, кружки и видео. python media.py messages.json wanted.json outdir
# В wanted: start, dur — кусок записи; crop, rotate, max — для фото.
import json,sys,os,subprocess
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageOps
data,want,out=sys.argv[1:4]
M={m['id']:m for m in json.load(open(data,encoding='utf-8'))}
W=json.load(open(want,encoding='utf-8'))
os.makedirs(out,exist_ok=True)
VF="scale='if(gt(iw,ih),-2,min(720,iw))':'if(gt(iw,ih),min(720,ih),-2)'"
def one(w):
    m=M.get(w['id'])
    if not m or not m.get('file'): return f"no file {w['id']}"
    i,k,f=w['id'],m['kind'],m['file']
    ss=['-ss',str(w['start'])] if w.get('start') else []
    try:
        if k=='photo':
            o=f'{out}/{i}.webp'
            if os.path.exists(o): return
            p=ImageOps.exif_transpose(Image.open(f)).convert('RGB')
            if w.get('rotate'): p=p.rotate(-90 if w['rotate'] is True else w['rotate'],expand=True)
            if w.get('crop'):
                a,b,c,d=w['crop']; p=p.crop((int(a*p.width),int(b*p.height),int(c*p.width),int(d*p.height)))
            t=w.get("max",1600); p.thumbnail((t,t)); p.save(o,quality=84,method=5)
        elif k=='voice':
            o=f'{out}/{i}.m4a'
            if os.path.exists(o): return
            subprocess.run(['ffmpeg','-v','error','-y',*ss,'-i',f,'-vn','-ac','1','-c:a','aac','-b:a','64k','-movflags','+faststart',o],check=True)
        elif k in('round','video'):
            o=f'{out}/{i}.mp4'
            if os.path.exists(o): return
            subprocess.run(['ffmpeg','-v','error','-y','-threads','3',*ss,'-t',str(w.get('dur',60)),'-i',f,'-vf',VF,'-c:v','libx264','-crf','24','-preset','medium','-pix_fmt','yuv420p','-c:a','aac','-ac','1','-b:a','80k','-movflags','+faststart',o],check=True)
            subprocess.run(['ffmpeg','-v','error','-y','-ss','0.5','-i',o,'-frames:v','1','-q:v','3',f'{out}/{i}.jpg'],check=True)
    except Exception as e: return f'ERR {i} {k} {str(e)[:150]}'
with ThreadPoolExecutor(3) as ex: r=[x for x in ex.map(one,W) if x]
print(len(W),'wanted; problems:',r[:15])
print(round(sum(os.path.getsize(f'{out}/{x}') for x in os.listdir(out))/1e6,1),'MB total')
