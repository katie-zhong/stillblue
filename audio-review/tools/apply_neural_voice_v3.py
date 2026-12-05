from pathlib import Path
import json,shutil,subprocess,html
import numpy as np
from scipy.io import wavfile
R=Path(__file__).resolve().parents[1];SR=32000
A=R/'archive'/'v2'
if not A.exists():
 A.mkdir(parents=True)
 for name in ['radio','creatures','demo','ambience','effects','interface','music']:shutil.copytree(R/name,A/name)
 for name in ['LISTEN.html','manifest.json','validation.json','README.md']:shutil.copy2(R/name,A/name)
items=json.loads((A/'manifest.json').read_text());lookup={a['id']:a for a in items}
old={a['id']:dict(a) for a in items}
def save(id,x,peak=.62):
 if x.ndim==1:x=np.column_stack([x,x])
 x=x.copy();x-=x.mean(axis=0);n=min(160,len(x)//2)
 x[:n]*=np.linspace(0,1,n)[:,None];x[-n:]*=np.linspace(1,0,n)[:,None]
 x*=peak/(np.max(np.abs(x))+1e-12)
 a=lookup[id];wavfile.write(R/a['file'],SR,np.round(x*32767).astype(np.int16))
 a.update(duration=round(len(x)/SR,3),revision=3,peak_dbfs=round(20*np.log10(peak),2),rms_dbfs=round(20*np.log10(np.sqrt(np.mean(x*x))+1e-12),2))
for a in items:
 if a['category']!='radio':continue
 src=R/'voice-neural-source'/(a['id']+'.mp3')
 data=subprocess.check_output(['ffmpeg','-v','error','-i',str(src),'-f','f32le','-ac','1','-ar',str(SR),'-'])
 x=np.frombuffer(data,dtype='<f4').astype(float)
 save(a['id'],x)
 a['description']='Natural assistant voice v3: calm, conversational neural speech. No vocoder, metallic modulation, or added static.'
 a['source']='Microsoft en-US-JennyNeural via edge-tts; -3% rate; native pitch; level adjustment only'
demo=np.zeros((SR*60,2))
def mix(id,start,g):
 _,x=wavfile.read(R/lookup[id]['file']);x=x.astype(float)/32768
 i=round(start*SR);n=min(len(x),len(demo)-i);demo[i:i+n]+=x[:n]*g
for start in [0,24,48]:mix('amb_shallows',start,.4)
for id,start,g in [('hull_three_knocks',1,.4),('radio_intro',4,1),('swim_stroke_1',13,.5),('creature_shallows_chitter',15,.8),('creature_shallows_lunge',20,.75),('attack_hit',23,.6),('artifact_pickup',25,.65),('radio_artifact',28,1),('airlock_cycle',35,.5),('repair_complete',39,.65),('radio_return',43,1)]:mix(id,start,g)
save('start_here_shallows_mix',demo,.7)
lookup['start_here_shallows_mix']['description']='60-second v3 montage: natural assistant radio, v2 creature cries and roars, repair.'
lookup['start_here_shallows_mix']['source']='Original procedural sound effects mixed with Microsoft neural speech'
p=(A/'LISTEN.html').read_text(encoding='utf-8')
for a in items:
 o=old[a['id']]
 if a.get('revision')==3:
  p=p.replace(html.escape(o['description']),html.escape(a['description']))
  # Each audio card has its own title so target its metadata without altering other cards.
  start=p.index('<article><h3>'+a['id']+'</h3>');end=p.index('</article>',start)
  card=p[start:end].replace(str(o['duration'])+' s /',str(a['duration'])+' s /')
  p=p[:start]+card+p[end:]
p=p.replace('?v=2','?v=3').replace('stillblue-audio-review-v2','stillblue-audio-review-v3')
p=p.replace('Revision 2: fixed-pitch robot voices and longer creature cries, growls, and roars.','Revision 3: natural, conversational assistant voices. The longer v2 creature cries, growls, and roars are retained.')
p=p.replace('Radio still uses a processed Windows speech source.','Radio now uses Microsoft Jenny neural speech with native pitch and no robot effects. <a href="archive/v2/LISTEN.html">Compare mechanical v2</a>.')
(R/'LISTEN.html').write_text(p,encoding='utf-8')
checks=[]
for a in items:
 sr,x=wavfile.read(R/a['file']);y=x.astype(float)/32768
 assert sr==SR and x.ndim==2 and x.shape[1]==2
 assert np.max(np.abs(y))<.99 and np.sqrt(np.mean(y*y))>1e-5
 seam=float(np.max(np.abs(y[0]-y[-1])))
 if a['loop']:assert seam<.03
 checks.append(dict(id=a['id'],passed=True,frames=len(x),peak_dbfs=a['peak_dbfs'],loop_boundary_jump=round(seam,6)))
(R/'manifest.json').write_text(json.dumps(items,indent=2))
(R/'validation.json').write_text(json.dumps(checks,indent=2))
readme='''# Stillblue audio review: natural assistant voice (v3)

Open LISTEN.html. Radio is now natural, calm, conversational speech, with no vocoder, metallic modulation, pitch shifting, added static, or impersonation of a named assistant. The twelve source lines and reveal stages are unchanged.

Voice source: Microsoft en-US-JennyNeural, generated through edge-tts 7.4.2 at -3% rate and native pitch. Original MP3s and provider metadata are in voice-neural-source. The game dialogue was sent to the online speech service during generation; playback of the saved files is offline. Processing is format conversion, short edge fades, and peak adjustment only. This remains synthesized speech, not human voice acting.

The eight longer creature sounds from v2 remain unchanged, as do ambience, effects, interface cues, and optional music. The 60-second montage now uses the natural voice. All 55 active clips passed format, non-silence, clipping, and loop-boundary checks. Listening quality and voice preference still need user review.

Original listening pages and sounds remain in archive/v1 and archive/v2. V3 review notes use a separate browser key; older notes remain available on their archived page. No game integration, commit, or push was performed.

## Regeneration

Use tools/generate_neural_voice.py in the isolated environment at %LOCALAPPDATA%/stillblue-audio-env (edge-tts installed). It reuses existing source MP3s; to change a line or voice, first move its old source file aside. The script uses Windows certificate trust through pip's bundled truststore and keeps TLS verification enabled.

Then run `python audio-review/tools/apply_neural_voice_v3.py` using Python with NumPy and SciPy, and ffmpeg on PATH. The v2 archive is created once and preserved. Regeneration overwrites current radio WAVs, montage, listening page, README, manifest, and validation report. Export review notes first.

Provider documentation: https://github.com/rany2/edge-tts . These are review assets; no blanket provider license or commercial redistribution rights are asserted. Other audio provenance and original production notes are retained in archive/v2/README.md.
'''
(R/'README.md').write_text(readme,encoding='utf-8')
print('Updated 12 natural voice clips and montage; all 55 assets validated; v2 preserved.')
