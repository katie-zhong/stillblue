"""Refine chosen variant A through broken vocal phrasing; leave active assets unchanged."""
from pathlib import Path
import hashlib,json,html
import numpy as np
from scipy import signal
from scipy.io import wavfile
R=Path(__file__).resolve().parents[1];O=R/'experiments'/'a-refined';O.mkdir(parents=True,exist_ok=True);SR=32000
protected={p:hashlib.sha256(p.read_bytes()).hexdigest() for p in R.rglob('*.wav') if 'archive' not in p.parts and 'a-refined' not in p.parts}
def load(p):
 sr,x=wavfile.read(p);assert sr==SR;return x.astype(float)/32768
old=load(R/'experiments/death-whistle/01_breath_whistle.wav');current=load(R/'experiments/death-whistle/00_current_matched.wav')
mono=old.mean(axis=1)
# Recompose short excerpts instead of preserving the long rising/falling wolf phrase.
# Each burst uses a different source position, playback contour and spectral balance.
segments=[(.43,.62,1.21,0.,1.),(2.08,.37,1.37,.77,.72),(3.19,.79,.93,1.38,.9),(1.26,.44,1.16,2.52,.65),(4.14,.71,1.28,3.13,.8)]
out=np.zeros((int(4.7*SR),2));details=[]
for start,dur,ratio,at,g in segments:
 clip=mono[round(start*SR):round((start+dur)*SR)]
 # A small non-linear position change makes a brief pitch break inside the cry.
 n=round(len(clip)/ratio);u=np.linspace(0,1,n)
 speed=1+.09*np.tanh((u-.47)*28)+.025*np.sin(u*11)
 pos=np.cumsum(speed);pos=(pos-pos[0])/(pos[-1]-pos[0])*(len(clip)-1)
 y=np.interp(pos,np.arange(len(clip)),clip)
 # Shift partials slightly out of a familiar animal harmonic relationship.
 t=np.arange(n)/SR;z=signal.hilbert(y)
 shifted=np.real(z*np.exp(2j*np.pi*(85 if ratio>1 else 115)*t))
 y=.62*y+.38*shifted
 y=signal.sosfilt(signal.butter(2,[460,4100],btype='bandpass',fs=SR,output='sos'),y)
 # Smooth irregular vocal envelopes, not repetitive chattering or motor pulses.
 env=np.sin(np.pi*u)**.72
 env*=1-.4*np.exp(-((u-.58)/.045)**2)
 y*=env*g
 i=round(at*SR)
 for c in range(2):
  j=i+c*33;out[j:j+n,c]+=y
  for delay,gain in [(.071+c*.013,.12),(.187+c*.021,.055)]:
   j=i+round(delay*SR);count=min(n,len(out)-j)
   out[j:j+count,c]+=y[:count]*gain
 details.append(dict(source_start=start,source_duration=dur,speed_ratio=ratio,output_start=at))
# All three audition versions share average level. The shorter phrasing is intentional.
versions=[('00_current','Current creature sound',current),('01_original_A','Original A — your chosen direction',old),('02_refined_A','Refined A — broken, unfamiliar cries',out)]
arrays=[]
for _,_,x in versions:
 x=x.copy();x-=x.mean(axis=0);k=200;x[:k]*=np.linspace(0,1,k)[:,None];x[-k:]*=np.linspace(1,0,k)[:,None]
 x*=10**(-23/20)/(np.sqrt(np.mean(x*x))+1e-12);arrays.append(x)
gain=min(1,.55/max(np.max(np.abs(x)) for x in arrays));meta=[];montage=[]
for (id,title,_),x in zip(versions,arrays):
 x*=gain;wavfile.write(O/(id+'.wav'),SR,np.round(x*32767).astype(np.int16))
 meta.append(dict(id=id,title=title,file=id+'.wav',duration=round(len(x)/SR,3),peak_dbfs=round(20*np.log10(np.max(np.abs(x))),2),rms_dbfs=round(20*np.log10(np.sqrt(np.mean(x*x))),2)))
 montage.extend([x,np.zeros((int(SR*1.15),2))])
wavfile.write(O/'START_HERE.wav',SR,np.round(np.concatenate(montage[:-1])*32767).astype(np.int16))
for p in O.glob('*.wav'):
 sr,x=wavfile.read(p);assert sr==SR and x.ndim==2 and x.shape[1]==2 and np.std(x)>1 and np.max(np.abs(x.astype(float)))<32767
for p,h in protected.items():assert hashlib.sha256(p.read_bytes()).hexdigest()==h,p
(O/'manifest.json').write_text(json.dumps(dict(variants=meta,edits=details,source='../death-whistle/01_breath_whistle.wav',other_audio_unchanged=True),indent=2))
cards=''.join(f'<section><h2>{html.escape(a["title"])}</h2><p>{a["duration"]} seconds</p><audio controls preload="none" src="{a["file"]}"></audio></section>' for a in meta)
(O/'LISTEN.html').write_text('''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Stillblue — refined A</title><style>body{max-width:800px;margin:40px auto;padding:0 20px;font:17px system-ui;background:#101d22;color:#dfefec}p{line-height:1.5}section{border-top:1px solid #45606a;padding:15px 0;margin-top:24px}audio{width:100%}a{color:#8bdccc}button{font:inherit;padding:8px 16px}</style><h1>Variant A, with less howl</h1><p>The subtle breath-and-whistle character of A, reshaped into shorter, irregular cries. The long wolf-like phrase is broken into contrasting calls with small pitch breaks. This is a separate audition; active game sounds are untouched.</p><p>Comparison order: current → original A → refined A. Average playback levels are matched.</p><audio controls preload="none" src="START_HERE.wav"></audio><p><button id="stop">Stop audio</button></p>'''+cards+'''<p><a href="../death-whistle/LISTEN.html">Original A/B/C comparison</a> · <a href="../../LISTEN.html">Current sound pack</a></p><script>const p=[...document.querySelectorAll('audio')];p.forEach(x=>x.addEventListener('play',()=>p.forEach(y=>{if(x!==y)y.pause()})));document.querySelector('#stop').onclick=()=>p.forEach(x=>x.pause());</script></html>''',encoding='utf-8')
(O/'README.md').write_text('''# Refined variant A audition

Open LISTEN.html or START_HERE.wav. Order: current creature, original A, refined A. The refined cry uses A as its actual source, cuts it into five short irregular calls, changes the source region and playback contour for each call, adds small inharmonic partial shifts, reshapes the envelope, and keeps short low-level reflections. No new loud whistle layer was added.

This is a separate experiment, not an adopted change to the active pack. All existing audio, including A/B/C and radio, was verified byte-identical after generation. The current and A copies here are level-matched audition copies. Perceived loudness can still vary. Human listening approval is pending; checks cover WAV decoding, format, non-silence and peak limits only.

Source provenance: ../death-whistle/README.md and ../../creature-sources/CREDITS.md. Exact edits are in manifest.json and tools/refine_creature_a.py. Regenerate from repository root with `python audio-review/tools/refine_creature_a.py` (NumPy/SciPy). Only this experiment directory's generated files are overwritten.
''',encoding='utf-8')
print('Refined A generated and validated. All existing WAVs unchanged.')
