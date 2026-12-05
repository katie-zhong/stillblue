"""Non-destructive death-whistle-inspired creature audition; no active assets modified."""
from pathlib import Path
import hashlib,json,html
import numpy as np
from scipy import signal
from scipy.io import wavfile
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'experiments'/'death-whistle';OUT.mkdir(parents=True,exist_ok=True)
SR=32000;rng=np.random.default_rng(604)
active={p.relative_to(ROOT).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in ROOT.rglob('*.wav') if 'experiments' not in p.parts and 'archive' not in p.parts}
source=ROOT/'creatures'/'creature_wounded_cry.wav';sr,raw=wavfile.read(source);assert sr==SR
base=raw.astype(float)/32768;mono=base.mean(axis=1);n=len(mono);t=np.arange(n)/SR
# No claim of historical instrument replication: this is an atmospheric sound-design study.
# Irregular breath excites moving resonances, rather than a steadily pitched oscillator.
noise=rng.normal(size=n)
f,tt,z=signal.stft(noise,fs=SR,nperseg=1024,noverlap=768)
slow=np.interp(tt,np.linspace(0,tt[-1],19),rng.normal(0,1,19))
mid=np.interp(tt,np.linspace(0,tt[-1],63),rng.normal(0,1,63))
centers=1280+240*slow+95*mid
spectral=np.zeros_like(z.real)
for multiple,width,gain in [(1,210,1),(1.67,300,.7),(2.22,390,.22)]:
 spectral+=gain*np.exp(-.5*((f[:,None]-centers[None,:]*multiple)/width)**2)
spectral*=np.clip(f[:,None]/350,0,1)/(1+(f[:,None]/4800)**6)
_,whistle=signal.istft(z*spectral,fs=SR,nperseg=1024,noverlap=768)
whistle=whistle[:n];whistle/=np.std(whistle)+1e-9
# Follow the actual cry's swell, preserving irregular phrasing and breaks.
env=np.sqrt(np.maximum(signal.sosfilt(signal.butter(2,18,fs=SR,output='sos'),mono*mono),0))
env/=max(np.max(env),1e-9)
air=signal.sosfilt(signal.butter(2,[650,4200],btype='bandpass',fs=SR,output='sos'),rng.normal(size=n));air/=np.std(air)+1e-9
whistle*=env**.7
# A soft unstable upper whistle component sits inside the turbulent breath, not as a siren sweep.
pitch=np.interp(t,tt,centers)*.83
phase=2*np.pi*np.cumsum(pitch)/SR
voiced=np.sin(phase+.7*np.sin(phase*.493))*env*.07
texture=.83*whistle+.08*air*env+voiced
texture=signal.sosfilt(signal.butter(2,[420,4800],btype='bandpass',fs=SR,output='sos'),texture)
texture/=np.sqrt(np.mean(texture*texture))+1e-9
body=mono/(np.sqrt(np.mean(mono*mono))+1e-9)

def stereo(x,tail=.22):
 out=np.column_stack([x,x])
 for c in range(2):
  for delay,g in [(.037+c*.011,tail),(.119+c*.023,tail*.6),(.233+c*.019,tail*.25)]:
   k=int(delay*SR);out[k:,c]+=x[:-k]*g
 return out

def taper(x):
 x=x.copy();a=min(int(.08*SR),len(x)//2);b=min(int(.18*SR),len(x)//2)
 x[:a]*=np.linspace(0,1,a)[:,None];x[-b:]*=np.linspace(1,0,b)[:,None];return x

versions=[('00_current_matched','Current creature cry (volume-matched)',base,'The existing recorded-howl design, unchanged except comparison playback level.'),
 ('01_breath_whistle','A — Breath and whistle',stereo(.86*body+.38*texture,.16),'Closest to the current cry: added airy, unstable whistle pressure.'),
 ('02_death_whistle','B — Screaming whistle',stereo(.46*body+.9*texture,.2),'Stronger rushing breath and shifting resonances; the cry remains underneath.'),
 ('03_spectral_shriek','C — Hollow shriek',stereo(.22*body+1.15*texture,.29),'Most stylized: turbulent shriek with a distant hollow reflection.')]
# Common RMS level and common peak-safe scaling keep comparison from becoming a volume contest.
prepared=[]
for id,title,x,desc in versions:
 x=taper(x);x-=x.mean(axis=0);x*=10**(-23/20)/(np.sqrt(np.mean(x*x))+1e-9);prepared.append(x)
scale=min(1,.55/max(np.max(np.abs(x)) for x in prepared))
metadata=[];sequence=[];cursor=0
for (id,title,_,desc),x in zip(versions,prepared):
 x*=scale;wavfile.write(OUT/(id+'.wav'),SR,np.round(x*32767).astype(np.int16))
 metadata.append(dict(id=id,title=title,description=desc,file=id+'.wav',duration=round(n/SR,3),peak_dbfs=round(20*np.log10(np.max(np.abs(x))),2),rms_dbfs=round(20*np.log10(np.sqrt(np.mean(x*x))),2),montage_start=round(cursor,3)))
 sequence.extend([x,np.zeros((int(SR*1.3),2))]);cursor+=len(x)/SR+1.3
montage=np.concatenate(sequence[:-1]);wavfile.write(OUT/'START_HERE_comparison.wav',SR,np.round(montage*32767).astype(np.int16))
for p in OUT.glob('*.wav'):
 s,x=wavfile.read(p);assert s==SR and x.ndim==2 and np.max(np.abs(x.astype(float)))<32767 and np.std(x)>1
for p,digest in active.items():assert hashlib.sha256((ROOT/p).read_bytes()).hexdigest()==digest,p
(OUT/'manifest.json').write_text(json.dumps(dict(source='../../creatures/creature_wounded_cry.wav',source_sha256=active['creatures/creature_wounded_cry.wav'],variants=metadata,active_assets_unchanged=True),indent=2))
cards=[]
for a in metadata:
 cards.append(f'<section><h2>{html.escape(a["title"])}</h2><p>{html.escape(a["description"])}</p><audio controls preload="none" src="{a["file"]}"></audio><p><a download href="{a["file"]}">Download WAV</a></p></section>')
page='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Stillblue — creature whistle experiment</title><style>body{max-width:800px;margin:40px auto;padding:0 20px;font:17px system-ui;background:#101d22;color:#dfefec}p{line-height:1.5}section{border-top:1px solid #45606a;margin-top:30px;padding:15px 0}audio{width:100%}a{color:#8bdccc}button{font:inherit;padding:8px 16px}</style><h1>Creature whistle experiment</h1><p>Nothing in the current sound pack has been replaced. Compare the same cry at matched average levels: current, A, B, then C. These are death-whistle-inspired sound-design sketches, not authentic instrument recordings.</p><p>Start at a modest listening volume: these variants emphasize higher, sharper frequencies.</p><audio controls preload="none" src="START_HERE_comparison.wav"></audio><p>Full comparison: current → A → B → C, with short silent gaps.</p><button id="stop">Stop audio</button>'''+''.join(cards)+'''<p><a href="../../LISTEN.html">Back to current sound pack</a></p><script>const ps=[...document.querySelectorAll('audio')];ps.forEach(p=>p.addEventListener('play',()=>ps.forEach(q=>{if(q!==p)q.pause()})));document.querySelector('#stop').onclick=()=>ps.forEach(p=>p.pause());</script></html>'''
(OUT/'LISTEN.html').write_text(page,encoding='utf-8')
(OUT/'README.md').write_text('''# Death-whistle-inspired creature audition

This is a separate experiment. The active pack, voices, creature clips, main listening page, and existing review notes are untouched. No revert is necessary unless one of these variants is later adopted.

Open LISTEN.html, or play START_HERE_comparison.wav. Order: current (comparison-level adjustment only), A (subtle airy whistle), B (stronger screaming whistle), C (hollow spectral shriek). All use the same underlying wounded cry and matched RMS levels with common peak-safe scaling. Perceived loudness can still differ with spectral balance.

Source body: ../../creatures/creature_wounded_cry.wav; recorded-source provenance is in ../../creature-sources/CREDITS.md. Added material is original seeded noise excitation, moving resonant bands, a small unstable tonal layer, envelope following, and short reflections. This is an inspired sound design, not a reconstruction or recording of an Aztec instrument. No external calls or downloads were used in this experiment.

Regenerate with `python audio-review/tools/death_whistle_experiment.py` (NumPy and SciPy). Only files within this experiment directory are replaced. SHA256 checks confirm active WAV assets were untouched. WAV decoding, non-silence, peak limits, and comparative RMS levels were checked; subjective approval is pending.
''',encoding='utf-8')
print('Created 3 experimental variants plus matched baseline and comparison montage. All active WAV hashes unchanged.')
print(json.dumps(metadata,indent=2))
