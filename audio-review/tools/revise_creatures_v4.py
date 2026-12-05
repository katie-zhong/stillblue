"""Recorded-howl creature redesign. Requires NumPy, SciPy and ffmpeg."""
from pathlib import Path
import json,shutil,subprocess,html,hashlib
import numpy as np
from scipy import signal
from scipy.io import wavfile
R=Path(__file__).resolve().parents[1];SR=32000;A=R/'archive'/'v3'
if not A.exists():
 A.mkdir(parents=True)
 for name in ['radio','creatures','demo','ambience','effects','interface','music']:shutil.copytree(R/name,A/name)
 for name in ['LISTEN.html','manifest.json','validation.json','README.md']:shutil.copy2(R/name,A/name)
items=json.loads((A/'manifest.json').read_text());lookup={a['id']:a for a in items}
SOURCE=R/'creature-sources'/'wolf-howls.ogg'
# Preserve the actual animal pitch movement and breath instead of a periodic synth oscillator.
def phrase(start,dur,pitch=1.,speed=1.,reverse=False):
 filters=f'highpass=f=200,lowpass=f=4400,afftdn=nf=-30,asetrate=32000*{pitch},aresample=32000,atempo={speed/pitch}'
 data=subprocess.check_output(['ffmpeg','-v','error','-ss',str(start),'-t',str(dur),'-i',str(SOURCE),'-ar','32000','-ac','1','-af',filters,'-f','f32le','-'])
 x=np.frombuffer(data,dtype='<f4').astype(float)
 if reverse:x=x[::-1].copy()
 x/=max(np.max(np.abs(x)),1e-8)
 n=min(int(.12*SR),len(x)//3);m=min(int(.45*SR),len(x)//3)
 x[:n]*=np.linspace(0,1,n);x[-m:]*=np.linspace(1,0,m)
 return x

def put(out,x,at,gain=1):
 i=round(at*SR);n=min(len(x),len(out)-i)
 if n>0:out[i:i+n]+=x[:n]*gain

def haunted(start,dur,pitch,speed,layer):
 x=phrase(start,dur,pitch,speed);n=len(x)+int(1.15*SR)
 out=np.zeros((n,2));out[:len(x),:]=x[:,None]
 # Asynchronous, differently pitched answering cries; no tremolo, revving ramps or sub-bass engine layer.
 if layer:
  other=phrase(min(start+1.3,21),min(dur,5),pitch*1.19,speed*.94)
  for c in range(2):put(out[:,c],other,.32+c*.11,.24)
 for c in range(2):
  for delay,g in [(.173+c*.037,.18),(.431+c*.053,.12),(.789+c*.071,.07)]:put(out[:,c],x,delay,g)
 # Brief reversed vocal intake creates an unnatural inhaling onset without repeating a periodic tone.
 breath=phrase(start,.35,pitch*1.12,1,True)
 for c in range(2):put(out[:,c],breath,0,.15)
 return out

def save(id,x,cat,desc,stage=1,peak=.54,title=None):
 if x.ndim==1:x=np.column_stack([x,x])
 x=x.copy();x-=x.mean(axis=0);n=240
 x[:n]*=np.linspace(0,1,n)[:,None];x[-n:]*=np.linspace(1,0,n)[:,None]
 x*=peak/(np.max(np.abs(x))+1e-12)
 a=lookup.get(id)
 if a is None:a={'id':id};items.append(a);lookup[id]=a
 dest=R/cat/(id+'.wav');wavfile.write(dest,SR,np.round(x*32767).astype(np.int16))
 a.update(file=dest.relative_to(R).as_posix(),category=cat,description=desc,duration=round(len(x)/SR,3),loop=False,min_reveal_stage=stage,revision=4,
 peak_dbfs=round(20*np.log10(peak),2),rms_dbfs=round(20*np.log10(np.sqrt(np.mean(x*x))+1e-12),2),sample_rate=SR,channels=2,
 source='Edited/layered U.S. Fish and Wildlife Service wolf howl recording, public domain; see creature-sources/CREDITS.md',transcript=None)
 if title:a['display_name']=title
specs=[
 ('creature_shallows_chitter','Broken shoreline cry',.4,3.2,1.28,1.1,False,1),
 ('creature_shallows_lunge','Sharp hunting shriek',20,2.6,1.5,1.1,False,1),
 ('creature_wreckage_growl','Hollow wreckage lament',7,4.6,.88,.8,True,2),
 ('creature_deep_call','Distant abyss howl',13.1,5.1,.95,.72,True,3),
 ('creature_boss_warning','Overlapping predator wails',16.5,5.6,.86,.78,True,3),
 ('creature_wounded_cry','Fractured wounded cry',3.2,3.8,1.42,.93,True,2),
 ('creature_distant_roar','Answering cries in the dark',10,5.8,.91,.75,True,3),
 ('creature_close_growl','Close breathy howl',21.3,4.2,1.04,.86,False,2)]
for id,title,start,dur,pitch,speed,layer,stage in specs:
 save(id,haunted(start,dur,pitch,speed,layer),'creatures',title+' — recorded vocal source, wavering pitch, breath and echo; no motor oscillator.',stage,title=title)
# Dedicated creature audition, with silence between examples.
show=np.zeros((SR*38,2))
def mix(dst,id,at,g):
 _,x=wavfile.read(R/lookup[id]['file']);x=x.astype(float)/32768
 put(dst,x,at,g)
for id,at in [('creature_shallows_chitter',0),('creature_wounded_cry',6),('creature_deep_call',13),('creature_boss_warning',25)]:mix(show,id,at,.85)
save('creature_cries_showcase',show,'demo','38-second audition: shoreline cry, wounded cry, abyss howl, overlapping wails.',3,.6,'Start here: creature cries v4')
demo=np.zeros((SR*60,2))
for start in [0,24,48]:mix(demo,'amb_shallows',start,.4)
for id,start,g in [('hull_three_knocks',1,.4),('radio_intro',4,1),('swim_stroke_1',13,.5),('creature_shallows_chitter',15,.8),('creature_shallows_lunge',20,.75),('attack_hit',24,.6),('artifact_pickup',26,.65),('radio_artifact',29,1),('airlock_cycle',36,.5),('repair_complete',40,.65),('radio_return',44,1)]:mix(demo,id,start,g)
save('start_here_shallows_mix',demo,'demo','60-second montage with natural assistant voice and recorded-source creature cries.',1,.7)
lookup['start_here_shallows_mix']['source']='Existing original effects and neural radio mixed with revised recorded-source creature cries'
(R/'creature-sources'/'CREDITS.md').write_text('''# Creature audio source and processing

Source: [Wolf howls.ogg](https://commons.wikimedia.org/wiki/File:Wolf_howls.ogg), U.S. Fish and Wildlife Service. Wikimedia Commons identifies this official-duty federal recording as public domain. Original download: https://upload.wikimedia.org/wikipedia/commons/8/87/Wolf_howls.ogg . Retrieved 2026-12-05. Local source SHA256: '''+hashlib.sha256(SOURCE.read_bytes()).hexdigest()+'''.

The eight v4 creature clips are excerpts of this recording with filtering, mild denoising, pitch/time changes, a short reversed vocal intake, layering, fades and stereo echoes. They are not newly recorded animals or AI-generated performances. Stable legacy filenames were retained for compatibility; display names describe the new sounds. Exact cut points and processing are in tools/revise_creatures_v4.py.

A second source, Man howls like wolf.ogg by stilgar, was considered but could not be downloaded due to rate limiting. It is NOT used in these assets. No source was replaced with an error response or an uncredited substitute.
''',encoding='utf-8')
# Put the changed material first; preserve natural radio and all previous assets.
base=(A/'LISTEN.html').read_text(encoding='utf-8');start=base.index('<section>');end=base.index('<script>',start)
sections=[]
for cat in ['creatures','demo','radio','ambience','effects','interface','music']:
 cards=[]
 for a in [a for a in items if a['category']==cat]:
  title=html.escape(a.get('display_name',a['id']));desc=html.escape(a['description'])
  transcript='<blockquote>'+html.escape(a['transcript'])+'</blockquote>' if a.get('transcript') else ''
  cards.append(f'<article><h3>{title}</h3><p>{desc}</p><p>{a["duration"]} s / stage {a["min_reveal_stage"]}</p>{transcript}<audio controls preload="none" {"loop" if a["loop"] else ""} src="{a["file"]}?v=4"></audio><p><a href="{a["file"]}" download>Download WAV</a></p><label>Review <select data-id="{a["id"]}"><option>Unreviewed</option><option>Keep</option><option>Revise</option><option>Skip</option></select></label> <input aria-label="Notes for {title}" data-note="{a["id"]}" placeholder="Your notes"></article>')
 sections.append('<section><h2>'+cat.title()+'</h2>'+''.join(cards)+'</section>')
base=base[:start]+''.join(sections)+base[end:]
base=base.replace('stillblue-audio-review-v3','stillblue-audio-review-v4')
base=base.replace('Revision 3: natural, conversational assistant voices. The longer v2 creature cries, growls, and roars are retained.','Revision 4: recorded-source creature cries and howls replace the synth growls. Natural assistant radio is unchanged. <a href="archive/v3/LISTEN.html">Compare previous pack</a>.')
base=base.replace('Start with the radio and creature sections.','Start with the creature section or the creature-only showcase below.')
(R/'LISTEN.html').write_text(base,encoding='utf-8')
checks=[]
for a in items:
 sr,x=wavfile.read(R/a['file']);y=x.astype(float)/32768
 assert sr==SR and x.ndim==2 and x.shape[1]==2 and np.max(np.abs(y))<.99 and np.sqrt(np.mean(y*y))>1e-5
 seam=float(np.max(np.abs(y[0]-y[-1])))
 if a['loop']:assert seam<.03
 checks.append(dict(id=a['id'],passed=True,frames=len(x),peak_dbfs=a['peak_dbfs'],loop_boundary_jump=round(seam,6)))
for cat in ['radio','ambience','effects','interface','music']:
 for f in (R/cat).glob('*.wav'):assert f.read_bytes()==(A/cat/f.name).read_bytes(),f
(R/'manifest.json').write_text(json.dumps(items,indent=2));(R/'validation.json').write_text(json.dumps(checks,indent=2))
(R/'README.md').write_text('''# Stillblue audio review v4: recorded cries and howls

Open LISTEN.html. Start with the creature section or demo/creature_cries_showcase.wav. All eight creature voices now use edited recorded wolf vocalizations instead of low-frequency oscillator synthesis. The aim is eerie, wavering cries, howls and shrieks, with breath and irregular vocal movement. No added periodic engine-like modulation is used.

The natural assistant radio from v3 and all ambience, effects, interface cues and music are unchanged (byte comparison verified). The montage uses the new creature sounds. There are 56 active clips. The previous complete pack is in archive/v3; earlier archives remain intact. New review notes have their own v4 browser key.

Sources, public-domain status, original downloads and processing are documented in creature-sources/CREDITS.md. Legacy creature filenames remain stable, but the listening page displays names reflecting the new sounds. Do not infer the type of sound from an old filename containing growl or roar.

Regenerate with `python audio-review/tools/revise_creatures_v4.py` (NumPy, SciPy, ffmpeg required; downloaded source must be present). Existing archives are not overwritten. Regeneration replaces current creature WAVs, two demo mixes, manifest, validation report, listening page and this README.

All files pass decoding, non-silence and clipping checks; loops pass seam checks. These are technical checks, not subjective listening approval. Original source recording quality and room/background texture remain audible in the processed effects. Review them in context before integration. No game integration, commit, or push was performed.

Voice provenance and regeneration instructions remain in archive/v3/README.md.
''',encoding='utf-8')
print('Rebuilt 8 creature voices from recorded howls; 56 clips validated; radio and other categories unchanged.')
