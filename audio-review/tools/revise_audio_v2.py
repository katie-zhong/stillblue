"""Revision 2: fixed-pitch robot vocoder and longer, layered creature vocalizations.
Run after generate_audio.py. Original review pack is archived once, never overwritten.
"""
from pathlib import Path
import shutil,json,math,html
import numpy as np
from scipy import signal
from scipy.io import wavfile
R=Path(__file__).resolve().parents[1]; SR=32000; rng=np.random.default_rng(9205)
A=R/'archive'/'v1'
if not A.exists():
    A.mkdir(parents=True)
    for name in ['radio','creatures','demo','ambience','effects','interface','music','voice-source']:
        shutil.copytree(R/name,A/name)
    for name in ['LISTEN.html','manifest.json','validation.json','README.md','voice-lines.json']:
        shutil.copy2(R/name,A/name)
items=json.loads((A/'manifest.json').read_text()); lookup={x['id']:x for x in items}

def filt(x,lo,hi):
    return signal.sosfilt(signal.butter(3,[lo,hi],btype='bandpass',fs=SR,output='sos'),x)
def lp(x,hz):return signal.sosfilt(signal.butter(2,hz,fs=SR,output='sos'),x)
def ramp(x,a=.02,r=.12):
    y=x.copy(); n=min(int(a*SR),len(y)//2); m=min(int(r*SR),len(y)//2)
    y[:n]*=np.linspace(0,1,n)**1.4; y[-m:]*=np.linspace(1,0,m)**1.4
    return y

def read(p):
    sr,x=wavfile.read(p); x=x.astype(float)/32768
    if x.ndim>1:x=x.mean(axis=1)
    if sr!=SR:
        g=math.gcd(sr,SR); x=signal.resample_poly(x,SR//g,sr//g)
    return x

def save(id,x,cat,desc,stage=1,peak=.57,transcript=None):
    if x.ndim==1:x=np.column_stack([x,x])
    x-=x.mean(axis=0); x=np.column_stack([ramp(x[:,c],.008,.05) for c in range(2)])
    x*=peak/(np.max(np.abs(x))+1e-12)
    dest=R/cat/(id+'.wav'); dest.parent.mkdir(exist_ok=True)
    wavfile.write(dest,SR,np.round(x*32767).astype(np.int16))
    a=lookup.get(id)
    if a is None:
        a={'id':id};items.append(a);lookup[id]=a
    a.update(file=dest.relative_to(R).as_posix(),category=cat,description=desc,duration=round(len(x)/SR,3),loop=False,
      min_reveal_stage=stage,peak_dbfs=round(20*np.log10(np.max(np.abs(x))+1e-12),2),rms_dbfs=round(20*np.log10(np.sqrt(np.mean(x*x))+1e-12),2),
      sample_rate=SR,channels=2,transcript=transcript,revision=2,
      source='Microsoft Zira source; original 22-band robot vocoder, consonant preservation, metallic modulation' if transcript else 'Original procedural glottal/formant/noise synthesis; no external recordings')
    return x

def robot(x):
    # Fixed oscillator replaces human intonation; speech envelopes articulate each band.
    x=filt(x,100,6500); x/=max(np.max(np.abs(x)),1e-6)
    t=np.arange(len(x))/SR
    carrier=signal.sawtooth(2*np.pi*98*t,width=.18)+.3*signal.sawtooth(2*np.pi*196*t,width=.35)
    carrier+=.035*rng.normal(size=len(t))
    edges=np.geomspace(110,6000,23); out=np.zeros(len(x))
    for low,high in zip(edges[:-1],edges[1:]):
        band=filt(x,low,high); env=np.sqrt(np.maximum(lp(band*band,35),0))
        wave=filt(carrier,low,high); wave/=np.sqrt(np.mean(wave*wave)+1e-8)
        out+=wave*env
    out/=max(np.max(np.abs(out)),1e-6)
    # Preserve consonants and a little original articulation; avoid pure unintelligible buzz.
    consonants=signal.sosfilt(signal.butter(3,2600,btype='highpass',fs=SR,output='sos'),x)
    y=.76*out+.13*x+.2*consonants+.085*x*np.sin(2*np.pi*47*t)
    y=np.tanh(y*1.4)
    k=int(.019*SR); y[k:]+=.13*y[:-k].copy()
    return ramp(y,.015,.06)

lines=json.loads((R/'voice-lines.json').read_text(encoding='utf-8-sig'))
for line in lines:
    x=robot(read(R/'voice-source'/(line['id']+'.wav')))
    out=np.zeros(len(x)+int(.45*SR));out[int(.2*SR):int(.2*SR)+len(x)]=x
    for id,start,g in [('radio_open',0,.12),('radio_close',len(out)/SR-.18,.12)]:
        s=read(R/'interface'/(id+'.wav'));at=round(start*SR);n=min(len(s),len(out)-at);out[at:at+n]+=s[:n]*g
    save(line['id'],out,'radio',f"Robot radio v2 / {line['event']}. Fixed-pitch vocoder, metallic resonance, retained consonants.",line['stage'],.62,line['text'])

def monster(d,base,style):
    t=np.arange(round(d*SR))/SR;u=t/d
    rough=lp(rng.normal(size=len(t)),14);rough/=np.std(rough)+1e-9
    if style=='cry':
        pitch=base*(.7+1.5*np.sin(np.pi*np.clip(u*1.12,0,1))**1.3)
        shape=np.sin(np.pi*u)**.7*(.72+.28*np.sin(2*np.pi*.8*t)**2)
        forms=[620,1450,2550]
    elif style=='roar':
        pitch=base*(.78+.6*np.exp(-((u-.22)/.17)**2)-.22*u)
        shape=np.sin(np.pi*u)**.45*(.85+.15*np.sin(2*np.pi*1.6*t))
        forms=[310,780,1550]
    else:
        pitch=base*(1+.1*np.sin(2*np.pi*.47*t)-.22*u)
        shape=np.sin(np.pi*u)**.6*(.7+.3*np.sin(2*np.pi*.9*t)**2)
        forms=[240,590,1100]
    pitch*=1+.025*rough+.018*np.sin(2*np.pi*5.8*t)
    phase=2*np.pi*np.cumsum(pitch)/SR
    glottal=signal.sawtooth(phase,width=.78)
    glottal*=.65+.35*np.sin(2*np.pi*(21 if style=='roar' else 13)*t+.5*np.sin(t))**2
    breath=filt(rng.normal(size=len(t)),80,5200);breath/=np.std(breath)+1e-9
    source=.6*glottal+.28*np.sin(phase*.5)+.18*breath
    y=np.zeros(len(t))
    for f,g in zip(forms,[1,.6,.32]):
        v=filt(source,f*.72,f*1.3);v/=np.std(v)+1e-9;y+=g*v
    y+=.35*lp(source,190)+.14*breath
    y=np.tanh(y*.68)*shape
    # Wheezing opening and a decaying breath after the voiced peak.
    y+=.19*breath*(np.exp(-((u-.07)/.045)**2)+.75*np.exp(-((u-.88)/.07)**2))
    y=ramp(y,.12,.5)
    # Stereo reflections provide scale; retain a strong centered source.
    stereo=np.column_stack([y,y])
    for c in range(2):
        for delay,g in [(.13+c*.027,.2),(.31+c*.043,.12),(.57+c*.061,.07)]:
            k=int(delay*SR);stereo[k:,c]+=g*y[:-k]
    return stereo

specs=[
 ('creature_shallows_chitter',3.6,175,'cry',1,'Strained wet cry with ragged breath; replaces the short electronic chitter.'),
 ('creature_shallows_lunge',2.6,100,'roar',1,'Snarl opening into a short hoarse roar; visual attack timing must be retuned.'),
 ('creature_wreckage_growl',6.2,58,'growl',2,'Long chesty growl with throat rattle and a wheezing exhale.'),
 ('creature_deep_call',8.5,115,'cry',3,'Distant rising and falling anguished cry with slow underwater reflections.'),
 ('creature_boss_warning',7,44,'roar',3,'Deep inhalation, heavy layered roar, and a rough decaying throat tail.'),
 ('creature_wounded_cry',4.8,215,'cry',2,'Higher ragged wounded cry; nonverbal and unsettling.'),
 ('creature_distant_roar',9,37,'roar',3,'Large distant roar with subharmonic body and cavernous reflections.'),
 ('creature_close_growl',5.4,73,'growl',2,'Close throaty growl with irregular rasp and breath.')]
for id,d,f,style,stage,desc in specs:save(id,monster(d,f,style),'creatures',desc,stage,.53)

# Re-time the demo so longer creature/voice tails do not overlap speech.
demo=np.zeros((SR*60,2))
def mix(id,start,g):
    _,x=wavfile.read(R/lookup[id]['file']);x=x.astype(float)/32768
    i=round(start*SR);n=min(len(x),len(demo)-i);demo[i:i+n]+=g*x[:n]
for start in [0,24,48]:mix('amb_shallows',start,.4)
for id,start,g in [('hull_three_knocks',1,.4),('radio_intro',4,1),('swim_stroke_1',13,.5),
 ('creature_shallows_chitter',15,.8),('creature_shallows_lunge',20,.75),('attack_hit',23,.6),
 ('artifact_pickup',25,.65),('radio_artifact',28,1),('airlock_cycle',35,.5),('repair_complete',39,.65),
 ('radio_return',43,1)]:mix(id,start,g)
save('start_here_shallows_mix',demo,'demo','60-second v2 review montage: robot radio, longer creature cries and roars, repair.',peak=.7)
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
# Keep the original review controls and layout; version notes independently.
page=(A/'LISTEN.html').read_text(encoding='utf-8')
start=page.index('<section>');end=page.index('<script>',start)
sections=[]
for cat in ['radio','creatures','demo','ambience','effects','interface','music']:
    cards=[]
    for a in [a for a in items if a['category']==cat]:
        transcript='<blockquote>'+html.escape(a['transcript'])+'</blockquote>' if a.get('transcript') else ''
        cards.append(f'<article><h3>{a["id"]}</h3><p>{html.escape(a["description"])}</p><p>{a["duration"]} s / stage {a["min_reveal_stage"]}</p>{transcript}<audio controls preload="none" {"loop" if a["loop"] else ""} src="{a["file"]}?v=2"></audio><p><a href="{a["file"]}" download>Download WAV</a></p><label>Review <select data-id="{a["id"]}"><option>Unreviewed</option><option>Keep</option><option>Revise</option><option>Skip</option></select></label> <input aria-label="Notes for {a["id"]}" data-note="{a["id"]}" placeholder="Your notes"></article>')
    sections.append('<section><h2>'+cat.title()+'</h2>'+''.join(cards)+'</section>')
page=page[:start]+''.join(sections)+page[end:]
page=page.replace('stillblue-audio-review-v1','stillblue-audio-review-v2')
page=page.replace('Radio uses a Windows voice as an acting placeholder.', 'Revision 2: fixed-pitch robot voices and longer creature cries, growls, and roars. Start with the radio and creature sections. <a href="archive/v1/LISTEN.html">Compare original v1</a>. Radio still uses a processed Windows speech source.')
(R/'LISTEN.html').write_text(page,encoding='utf-8')
readme=(A/'README.md').read_text(encoding='utf-8')
readme='# Revision 2: robot radio and creature voices\n\nOpen LISTEN.html. Radio clips now use a 22-band fixed-pitch vocoder, metallic modulation, a short resonant delay, and consonant preservation. The original speech source remains Windows Zira; this is deliberately mechanical robot processing, not new voice acting.\n\nEight creature clips now use breath, glottal harmonics, subharmonics, formant filtering, rough modulation, and stereo reflections. Lengths range from 2.6 to 9 seconds. They are original synthesized vocal effects, not animal recordings. Retune animation cues to their new attack and release lengths.\n\nThe original complete pack and listening page remain in archive/v1. V2 review notes use a separate browser key. Ambience, music, interface, and other effects were left unchanged. The mixed demo is now 60 seconds.\n\nTo regenerate v2 after the original generator, run `python audio-review/tools/revise_audio_v2.py`. It preserves the original archive if one exists.\n\nAll 55 current clips passed format, non-silence, peak, and loop checks. Human listening approval is still pending.\n\n## Original production notes (v1)\n\n'+readme
(R/'README.md').write_text(readme,encoding='utf-8')
print('V2: 12 robot radio clips; 8 creature vocals; 55 current clips validated. Original v1 archived.')
