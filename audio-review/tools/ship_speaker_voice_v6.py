"""V6: natural speech projected through a small ship speaker into a reflective cabin."""
from pathlib import Path
import json,shutil,html,subprocess
import numpy as np
from scipy import signal
from scipy.io import wavfile
R=Path(__file__).resolve().parents[1];A=R/'archive'/'v5';SR=32000;rng=np.random.default_rng(505)
if not A.exists():
 A.mkdir(parents=True)
 for name in ['radio','creatures','demo','ambience','effects','interface','music']:shutil.copytree(R/name,A/name)
 for name in ['LISTEN.html','manifest.json','validation.json','README.md']:shutil.copy2(R/name,A/name)
items=json.loads((A/'manifest.json').read_text());lookup={a['id']:a for a in items}
def put(dst,src,at,g=1):
 i=round(at*SR);n=min(len(src),len(dst)-i)
 if n>0:dst[i:i+n]+=src[:n]*g

def speaker(x):
 # Constrained bandwidth gives a physical small-speaker tone; voice pitch stays untouched.
 x=signal.sosfilt(signal.butter(3,[430,2900],btype='bandpass',fs=SR,output='sos'),x)
 x/=max(np.max(np.abs(x)),1e-9)
 # A gentle enclosure resonance, not a vocoder or a synthetic carrier.
 b,a=signal.iirpeak(1450,2.6,fs=SR);x+=.22*signal.lfilter(b,a,x)
 x=np.tanh(x*1.25)/1.25
 env=np.sqrt(np.maximum(signal.sosfilt(signal.butter(2,20,fs=SR,output='sos'),x*x),0))
 hiss=signal.sosfilt(signal.butter(2,[1100,4800],btype='bandpass',fs=SR,output='sos'),rng.normal(size=len(x)))
 x+=hiss*.012*np.clip(env*9,0,1)
 # Electrical tick texture follows active speech, rather than adding constant loud static.
 clicks=np.zeros(len(x));indices=rng.integers(0,len(x),max(1,int(len(x)/SR*5)))
 clicks[indices]=rng.uniform(-.025,.025,len(indices))*np.clip(env[indices]*8,0,1)
 x+=signal.lfilter([1,.4,.15],[1],clicks)
 out=np.zeros((len(x)+int(.55*SR),2))
 for c in range(2):
  put(out[:,c],x,.025+c*.0008,.72)
  for delay,g in [(.009+c*.001,.20),(.022+c*.003,.17),(.041+c*.005,.13),(.073+c*.007,.09),(.119+c*.009,.055)]:put(out[:,c],x,delay,g)
  # Dense, short, dark room tail: metal cabin scale rather than long cathedral echo.
  n=int(.43*SR);t=np.arange(n)/SR
  ir=rng.normal(size=n)*np.exp(-t/0.075)
  ir=signal.sosfilt(signal.butter(2,2200,fs=SR,output='sos'),ir)
  ir/=np.sqrt(np.sum(ir*ir))+1e-9
  tail=signal.fftconvolve(x,ir)*.14
  put(out[:,c],tail,.047+c*.003)
 return out

def save(id,x,cat,description,stage=1,peak=.56,transcript=None,source=None):
 if x.ndim==1:x=np.column_stack([x,x])
 x=x.copy();x-=x.mean(axis=0)
 n=240;x[:n]*=np.linspace(0,1,n)[:,None];x[-n:]*=np.linspace(1,0,n)[:,None]
 x*=peak/(np.max(np.abs(x))+1e-12)
 dest=R/cat/(id+'.wav');wavfile.write(dest,SR,np.round(x*32767).astype(np.int16))
 a=lookup.get(id)
 if a is None:a={'id':id};items.append(a);lookup[id]=a
 a.update(file=dest.relative_to(R).as_posix(),category=cat,description=description,duration=round(len(x)/SR,3),loop=False,min_reveal_stage=stage,revision=6,
 peak_dbfs=round(20*np.log10(peak),2),rms_dbfs=round(20*np.log10(np.sqrt(np.mean(x*x))+1e-12),2),sample_rate=SR,channels=2,transcript=transcript,source=source)

pacing=[]
def tighten_speech(x, id):
 # Analyze the unprocessed voice so room reflections do not conceal sentence gaps.
 frame=320
 padded=np.pad(x,(0,(-len(x))%frame))
 energy=np.sqrt(np.mean(padded.reshape(-1,frame)**2,axis=1))
 quiet=energy < 10**(-43/20)
 changes=np.diff(np.r_[False,quiet,False].astype(int))
 runs=list(zip(np.flatnonzero(changes==1)*frame,np.flatnonzero(changes==-1)*frame))
 parts=[];cursor=0;removed=0;gaps=0
 for start,end in runs:
  end=min(end,len(x));length=end-start
  if start==0:
   keep=min(length,int(.045*SR));parts.append(x[end-keep:end]);cursor=end;removed+=length-keep
  elif end==len(x):
   parts.append(x[cursor:start]);keep=min(length,int(.08*SR));parts.append(x[start:start+keep]);cursor=end;removed+=length-keep
  elif length>=int(.28*SR):
   # Keep silence on either side of the splice so word endings are not cut.
   half=int(.09*SR)
   left=x[cursor:start+half].copy();right=x[end-half:end].copy()
   k=min(96,len(left),len(right));left[-k:]*=np.linspace(1,0,k);right[:k]*=np.linspace(0,1,k)
   parts.extend([left,right]);cursor=end;removed+=length-2*half;gaps+=1
 parts.append(x[cursor:]);y=np.concatenate(parts)
 # FFmpeg atempo preserves pitch while increasing speaking pace by eight percent.
 data=subprocess.check_output(['ffmpeg','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','pipe:0','-af','atempo=1.08','-f','f32le','pipe:1'],input=y.astype('<f4').tobytes())
 y=np.frombuffer(data,dtype='<f4').astype(float)
 pacing.append(dict(id=id,original_speech_seconds=round(len(x)/SR,3),tightened_speech_seconds=round(len(y)/SR,3),long_gaps_shortened=gaps,silence_removed_seconds=round(removed/SR,3),speed=1.08))
 return y

for a in list(items):
 if a['category']!='radio':continue
 data=subprocess.check_output(['ffmpeg','-v','error','-i',str(R/'voice-neural-source'/(a['id']+'.mp3')),'-f','f32le','-ac','1','-ar',str(SR),'-'])
 x=np.frombuffer(data,dtype='<f4').astype(float)
 save(a['id'],speaker(tighten_speech(x,a['id'])),'radio','V6 ship projector: shorter sentence pauses and 8% faster delivery; same speaker texture and cabin reflections.',a['min_reveal_stage'],.56,a['transcript'],'Microsoft Jenny neural source; speaker EQ, gentle saturation, gated static, enclosure resonance and short stereo room reflections. Long quiet gaps shortened to about 0.17 seconds after tempo adjustment; 8% faster speech with original pitch. No vocoder.')
def mix(dst,id,at,g):
 _,x=wavfile.read(R/lookup[id]['file']);put(dst,x.astype(float)/32768,at,g)
first_start=.6
second_start=first_start+lookup['radio_intro']['duration']+.25
close_start=second_start+lookup['radio_return']['duration']+.12
preview=np.zeros((round((close_start+1)*SR),2))
mix(preview,'amb_rocket_interior',0,.6)
mix(preview,'radio_open',.3,.22)
mix(preview,'radio_intro',first_start,1)
mix(preview,'radio_return',second_start,1)
mix(preview,'radio_close',close_start,.2)
save('ship_projector_voice_preview',preview,'demo','Start here: tighter-paced cabin radio preview, with shorter gaps between lines.',peak=.62,source='Existing rocket interior ambience and faster ship-speaker neural voice')

demo=np.zeros((SR*60,2))
for start in [0,24,48]:mix(demo,'amb_shallows',start,.4)
for id,start,g in [('hull_three_knocks',1,.4),('radio_intro',4,1),('swim_stroke_1',13,.5),('creature_shallows_chitter',15,.8),('creature_shallows_lunge',20,.75),('attack_hit',24,.6),('artifact_pickup',26,.65),('radio_artifact',29,1),('airlock_cycle',36,.5),('repair_complete',40,.65),('radio_return',44,1)]:mix(demo,id,start,g)
save('start_here_shallows_mix',demo,'demo','60-second montage using the ship-speaker voice and recorded-source creature cries.',peak=.7,source='Existing effects, recorded-source creature cries and projector-filtered neural speech')
# Refresh the offline review page without touching other sound categories.
page=(A/'LISTEN.html').read_text(encoding='utf-8');start=page.index('<section>');end=page.index('<script>',start)
sections=[]
for cat in ['demo','radio','creatures','ambience','effects','interface','music']:
 entries=[a for a in items if a['category']==cat]
 if cat=='demo':entries.sort(key=lambda a:a['id']!='ship_projector_voice_preview')
 cards=[]
 for a in entries:
  title=html.escape(a.get('display_name',a['id']));text='<blockquote>'+html.escape(a['transcript'])+'</blockquote>' if a.get('transcript') else ''
  cards.append(f'<article><h3>{title}</h3><p>{html.escape(a["description"])}</p><p>{a["duration"]} s / stage {a["min_reveal_stage"]}</p>{text}<audio controls preload="none" {"loop" if a["loop"] else ""} src="{a["file"]}?v=6"></audio><p><a href="{a["file"]}" download>Download WAV</a></p><label>Review <select data-id="{a["id"]}"><option>Unreviewed</option><option>Keep</option><option>Revise</option><option>Skip</option></select></label> <input aria-label="Notes for {title}" data-note="{a["id"]}" placeholder="Your notes"></article>')
 sections.append('<section><h2>'+cat.title()+'</h2>'+''.join(cards)+'</section>')
page=page[:start]+''.join(sections)+page[end:]
page=page.replace('stillblue-audio-review-v5','stillblue-audio-review-v6')
a=page.index('<h1>');b=page.index('<button id="stop">',a)
page=page[:a]+'''<h1>Stillblue · ship speaker voice</h1><p>Revision 6: shorter sentence pauses and 8% faster speech, with the same ship-speaker sound. Narrower tone, soft electrical texture, and short cabin reflections. No robotic pitch or vocoder. Start with the cabin preview below.</p><p><a href="archive/v5/LISTEN.html">Compare previous pacing</a>. Creature sounds and other assets are unchanged. Playback starts only when you press play; selecting another clip pauses the previous one. Notes save in this browser when available; export to preserve them.</p>'''+page[b:]
(R/'LISTEN.html').write_text(page,encoding='utf-8')
checks=[]
for a in items:
 sr,x=wavfile.read(R/a['file']);y=x.astype(float)/32768
 assert sr==SR and x.ndim==2 and x.shape[1]==2 and np.max(np.abs(y))<.99 and np.sqrt(np.mean(y*y))>1e-5
 seam=float(np.max(np.abs(y[0]-y[-1])))
 if a['loop']:assert seam<.03
 checks.append(dict(id=a['id'],passed=True,frames=len(x),peak_dbfs=a['peak_dbfs'],loop_boundary_jump=round(seam,6)))
for cat in ['creatures','ambience','effects','interface','music']:
 for f in (R/cat).glob('*.wav'):assert f.read_bytes()==(A/cat/f.name).read_bytes(),f
(R/'manifest.json').write_text(json.dumps(items,indent=2));(R/'validation.json').write_text(json.dumps(checks,indent=2))
(R/'README.md').write_text('''# Stillblue audio v6: voice inside the rocket

Open LISTEN.html and start with demo/ship_projector_voice_preview.wav. The preview places the voice over rocket interior hum, with only a short gap between the two lines. All twelve radio lines now use the same in-ship projector/speaker treatment.

Speech is 8% faster without changing pitch. Quiet gaps longer than 280 ms are reduced to approximately 167 ms after tempo adjustment, before the room effect is applied. Leading and trailing source silence is also shortened. Individual word pauses remain intact. Measurements are in radio-pacing.json. The original neural source MP3s are unchanged. Processing: 430–2900 Hz speaker bandwidth, a gentle 1450 Hz enclosure resonance, mild saturation, quiet speech-gated electrical noise, short early reflections, and a dark 0.43-second room tail. No vocoder, fixed-pitch carrier, or pitch-shifted robot effect. The target is a natural person heard through a small hologram terminal in a metal cabin, rather than a close studio microphone.

The stereo clips contain baked room reflections for review; when integrated into a 3D engine, avoid doubling the room reverb or competing spatialization. Subtitles remain in the manifest. The processing is deliberately audible, but intelligibility still needs human review.

Creature clips, ambience, music, interface cues, and effects are byte-identical to v5. The complete previous pack is preserved in archive/v5. Earlier archives remain intact. Current notes use a separate v6 browser key. Voice source MP3s are untouched.

Run `python audio-review/tools/ship_speaker_voice_v6.py` to reproduce this pass (NumPy, SciPy and ffmpeg required). Existing archive/v5 is preserved. Generation replaces radio clips, the cabin preview, the main montage, listening page, README, manifest, and validation report.

57 current clips passed format, non-silence, clipping and loop-boundary checks. This is technical validation, not listening approval. Sources and original voice generation details remain in voice-neural-source/source.json, archive/v3/README.md, and creature-sources/CREDITS.md. No game integration, commit or push performed.
''',encoding='utf-8')
(R/'radio-pacing.json').write_text(json.dumps(pacing,indent=2))
print(json.dumps(pacing,indent=2))
print('V6: twelve ship-speaker voices plus cabin preview; 57 clips validated. Creature sounds unchanged.')
