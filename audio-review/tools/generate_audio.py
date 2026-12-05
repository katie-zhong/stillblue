"""Original deterministic review audio. Python + NumPy + SciPy; no downloaded samples."""
from pathlib import Path
import json, math, html
import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[1]
SR = 32000
RNG = np.random.default_rng(20261205)
items = []
rendered = {}

def time(d): return np.arange(round(SR*d))/SR

def fade(x, attack=.012, release=.08):
    x=x.copy(); a=min(round(attack*SR),len(x)//2); r=min(round(release*SR),len(x)//2)
    if a: x[:a] *= np.linspace(0,1,a)**1.5
    if r: x[-r:] *= np.linspace(1,0,r)**1.5
    return x

def noise(d, low=50, high=1800):
    x=RNG.normal(size=round(d*SR))
    y=signal.sosfilt(signal.butter(3,[low,high],btype='bandpass',fs=SR,output='sos'),x)
    return y/(np.std(y)+1e-9)

def tone(d, f, end=None):
    t=time(d)
    return np.sin(2*np.pi*(f*t+((end-f)/(2*d)*t*t if end is not None else 0)))

def echo(x, taps=((.13,.24),(.27,.13),(.43,.07))):
    y=x.copy()
    for delay,g in taps:
        k=round(delay*SR)
        if k<len(x): y[k:]+=g*x[:-k]
    return y

def add(dst,src,start,gain=1):
    i=round(start*SR); n=min(len(src),len(dst)-i)
    if n>0: dst[i:i+n]+=src[:n]*gain

def write(id, x, category, description, loop=False, stage=1, peak=.55, transcript=None):
    x=np.asarray(x,dtype=float)
    if x.ndim==1: x=np.column_stack([x,x])
    x-=np.mean(x,axis=0)
    if not loop:
        x=np.column_stack([fade(x[:,c],.006,.025) for c in range(2)])
    top=np.max(np.abs(x))
    if top: x*=peak/top
    p=ROOT/category/(id+'.wav'); p.parent.mkdir(exist_ok=True)
    wavfile.write(p,SR,np.round(x*32767).astype(np.int16))
    rendered[id]=x
    item=dict(id=id,file=p.relative_to(ROOT).as_posix(),category=category,description=description,
      duration=round(len(x)/SR,3),loop=loop,min_reveal_stage=stage,peak_dbfs=round(20*np.log10(np.max(np.abs(x))+1e-12),2),
      rms_dbfs=round(20*np.log10(np.sqrt(np.mean(x*x))+1e-12),2),sample_rate=SR,channels=2,transcript=transcript,
      source='Windows Microsoft Zira Desktop; filtered locally' if transcript else 'Original procedural synthesis; no external samples')
    items.append(item)

def periodic_bed(d, cutoff, bass, depth):
    n=round(d*SR); f=np.fft.rfftfreq(n,1/SR); t=time(d); chans=[]
    for c in range(2):
        spectrum=np.fft.rfft(RNG.normal(size=n))
        shape=(f/40)/(1+f/40)/(1+(f/cutoff)**3)
        shape[0]=0
        y=np.fft.irfft(spectrum*shape,n=n); y/=np.std(y)
        y*=.14*(1+.25*np.sin(2*np.pi*(3+c)*t/d+c))
        for hz,amp in [(bass,.13),(bass*1.5,.07),(bass*2.003,.04)]:
            hz=round(hz*d)/d
            y+=amp*np.sin(2*np.pi*hz*t+c*.35)*(1+.18*np.sin(2*np.pi*2*t/d))
        chans.append(y)
    return np.column_stack(chans)

def creature(d,base,kind):
    t=time(d); f=base*(1+.19*np.sin(2*np.pi*.7*t)) + 12*np.sin(2*np.pi*3.2*t)
    phase=2*np.pi*np.cumsum(f)/SR
    y=(np.sin(phase)+.34*np.sin(phase*2)+.13*np.sin(phase*3))*(.65+.35*np.sin(2*np.pi*kind*t)**2)
    y+=.07*noise(d,120,1100)
    return echo(fade(y,.24,.55))

# Periodic FFT beds and integer-cycle oscillators allow continuous, full-level loops.
for id,cut,bass,stage,desc in [
 ('amb_shallows',1100,82,1,'Soft water movement, airy shallows, distant suspended tones. 24-second seamless bed.'),
 ('amb_wreckage',560,55,2,'Dark filtered currents and resonant submerged metal. 24-second seamless bed.'),
 ('amb_deep',240,36,3,'Low water pressure and slow beating harmonics. 24-second seamless bed.'),
 ('amb_rocket_interior',340,110,1,'Warm ventilation and a steady protective electrical hum. 24-second seamless bed.')]:
    write(id,periodic_bed(24,cut,bass,1),'ambience',desc,True,stage,peak=.24)

# Looped restrained score textures, with wraparound tails.
for id,notes,desc in [('music_safe_harbor',[220,261.63,329.63,392],'Optional warm, sparse home-base motif; 24-second loop.'),
 ('music_uncertain_depths',[110,146.83,164.81,233.08],'Optional uneasy exploration texture; 24-second loop.')]:
    d=24; out=np.zeros((SR*d,2)); t=time(8)
    for j,start in enumerate(range(0,24,3)):
        f=notes[j%len(notes)]; v=(np.sin(2*np.pi*f*t)+.3*np.sin(2*np.pi*2*f*t))*np.exp(-t/2.3)
        v=fade(v,.04,.5)
        for c in range(2):
            at=(np.arange(len(v))+round((start+c*.06)*SR))%len(out)
            out[at,c]+=v*(.8 if (j+c)%2 else 1)
    write(id,out,'music',desc,True,1,peak=.23)

for id,base,d,kind,stage,desc in [
 ('creature_shallows_chitter',210,1.1,8,1,'Small defensive creature: wet, rapid warning chatter.'),
 ('creature_shallows_lunge',125,.8,4,1,'Short attack tell before a lunge.'),
 ('creature_wreckage_growl',74,2.5,2,2,'Resonant territorial growl, suited to a wreckage encounter.'),
 ('creature_deep_call',43,5,1,3,'Large distant call; no speech or early sentience reveal.'),
 ('creature_boss_warning',57,3.6,3,3,'Rising, throaty boss warning with space for a visual tell.')]:
    write(id,creature(d,base,kind),'creatures',desc,stage=stage,peak=.45)

# Designed one-shots; transient + body + decaying tail.
def impact(d,base):
    t=time(d)
    return fade(.65*tone(d,base,base*.35)*np.exp(-t*7)+.2*noise(d,90,2400)*np.exp(-t*18),.002,.09)

write('hull_creak',echo(fade(creature(3.5,95,1)*.5+noise(3.5,180,650)*.09,.2,.7)),'effects','Long flexing metal creak; scatter sparingly over the wreckage bed.',stage=2)
x=np.zeros(SR*3)
for at in [.15,.71,1.42]: add(x,impact(.8,180),at,.8)
write('hull_three_knocks',echo(x),'effects','Three muffled hull taps; optional atmosphere, no explicit story claim.')
write('distant_hull_impact',echo(impact(2.3,53)),'effects','Distant heavy impact against the rocket hull.')
for i in range(3):
    d=.55; t=time(d)
    write(f'swim_stroke_{i+1}',fade(noise(d,100,1400)*np.sin(np.pi*t/d)**2,.04,.12),'effects','Soft underwater movement variation; rotate to avoid repetition.',peak=.32)
for i in range(2):
    write(f'metal_step_{i+1}',impact(.38,170+i*35),'effects','Short boot contact inside the rocket.',peak=.38)
write('water_entry',echo(fade(noise(1.4,70,2300)*np.exp(-time(1.4)*2),.02,.3)),'effects','Water entry splash, quickly becoming muffled.')
write('airlock_cycle',fade(noise(2.5,200,1800)*.18+.3*tone(2.5,140,60)*np.exp(-time(2.5)),.05,.35),'effects','Pressure release and powered airlock movement.')
write('attack_swing',fade(noise(.42,180,3500)*np.sin(np.pi*time(.42)/.42)**2),'effects','Quick underwater weapon movement.')
write('attack_hit',impact(.65,210),'effects','Muted impact with shell-like resonance.')
write('player_damage',impact(.8,80),'effects','Low body-impact feedback, distinct from shell hits.')
write('repair_turn',fade(tone(.75,310,160)*.3+noise(.75,800,2300)*.12),'effects','Mechanical repair movement; use during a puzzle action.',peak=.4)
write('repair_lock',echo(impact(.5,420)),'effects','A repair component locks into place.',peak=.42)
write('radio_open',fade(noise(.26,500,4200)*.22+tone(.26,1150)*.07,.005,.04),'interface','Brief radio squelch before a voice line.',peak=.28)
write('radio_close',fade(noise(.18,600,3300)*.2+tone(.18,850,500)*.09,.005,.04),'interface','Radio transmission closes.',peak=.25)
write('ui_focus',fade(tone(.1,700)*np.exp(-time(.1)*38)),'interface','Quiet focus tick; do not use on every mouse movement.',peak=.2)
write('ui_confirm',fade(tone(.23,660,880)*np.exp(-time(.23)*9)),'interface','Confirm selection.',peak=.3)
write('ui_denied',fade(tone(.28,160)*np.exp(-time(.28)*7)),'interface','Unavailable action; pair with a visible reason.',peak=.28)

def sequence(freqs, spacing=.22, length=.5):
    out=np.zeros(round((len(freqs)*spacing+length+.4)*SR))
    for j,f in enumerate(freqs):
        t=time(length); add(out,fade((tone(length,f)+.2*tone(length,f*2))*np.exp(-t*5),.006,.1),j*spacing)
    return echo(out)
for id,freqs,desc in [
 ('artifact_pickup',[523.25,783.99,1046.5],'Bright but brief unique-part reward.'),
 ('repair_complete',[261.63,329.63,392,523.25],'Warm repair completion motif.'),
 ('journal_found',[392,523.25],'Quiet journal discovery cue; only trigger at permitted reveal stage.'),
 ('oxygen_50',[600],'Single advisory oxygen pulse.'),
 ('oxygen_25',[680,680],'Two warning pulses; accompany the 25 percent HUD state.'),
 ('oxygen_10',[840,840,840],'Three urgent pulses; rate-limit repeats and duck beneath speech.'),
 ('base_alert',[330,247,330],'Distinct descending hull alert.'),
 ('level_restart',[330,220,165],'Soft reset cue, no punishing loud sting.')]:
    write(id,sequence(freqs),'interface',desc,stage=2 if id=='journal_found' else 1,peak=.4)

lines=json.loads((ROOT/'voice-lines.json').read_text(encoding='utf-8-sig'))
for line in lines:
    sr,x=wavfile.read(ROOT/'voice-source'/(line['id']+'.wav'))
    if x.ndim>1: x=x.mean(axis=1)
    x=x.astype(float); x/=max(np.max(np.abs(x)),1)
    if sr!=SR:
        g=math.gcd(sr,SR); x=signal.resample_poly(x,SR//g,sr//g)
    x=signal.sosfilt(signal.butter(3,[280,3300],fs=SR,btype='bandpass',output='sos'),x)
    x=np.tanh(x*1.5); x+=noise(len(x)/SR,500,3400)*.008
    x=fade(x,.012,.05)
    out=np.zeros(len(x)+round(.45*SR)); add(out,x,.2)
    add(out,rendered['radio_open'][:,0],0,.22); add(out,rendered['radio_close'][:,0],len(out)/SR-.18,.2)
    write(line['id'],out,'radio',f"Placeholder radio voice / {line['event']}. Windows Zira, not final acting.",stage=line['stage'],peak=.62,transcript=line['text'])

# Short authored mix demonstrates relative levels, not a scripted gameplay recording.
demo=np.zeros((SR*42,2)); bed=rendered['amb_shallows']
for start in [0,24]: add(demo,bed,start,.48)
for id,start,g in [('hull_three_knocks',1,.45),('radio_intro',4,1),('swim_stroke_1',12,.6),
 ('creature_shallows_chitter',13,.65),('attack_swing',15,.7),('attack_hit',15.4,.65),
 ('artifact_pickup',17,.7),('radio_artifact',20,1),('airlock_cycle',27,.6),('repair_turn',30,.6),
 ('repair_complete',32,.65),('radio_return',35,1)]: add(demo,rendered[id],start,g)
write('start_here_shallows_mix',demo,'demo','42-second review montage: water, creature, encounter, pickup, repair, radio. Not gameplay.',peak=.7)

# Validate decoded files and loop seams; this is signal validation, not listening approval.
checks=[]
for item in items:
    sr,x=wavfile.read(ROOT/item['file']); y=x.astype(float)/32768
    assert sr==SR and x.ndim==2 and x.shape[1]==2 and np.max(np.abs(y))<.99
    assert np.sqrt(np.mean(y*y))>1e-5
    seam=float(np.max(np.abs(y[0]-y[-1])))
    if item['loop']: assert seam<.03, (item['id'],seam)
    checks.append(dict(id=item['id'],frames=len(x),peak_dbfs=item['peak_dbfs'],loop_boundary_jump=round(seam,6),passed=True))
(ROOT/'manifest.json').write_text(json.dumps(items,indent=2),encoding='utf-8')
(ROOT/'validation.json').write_text(json.dumps(checks,indent=2),encoding='utf-8')

# Plain offline review sheet, all paths relative and no dependencies/fetch required.
sections=[]
for category in ['demo','ambience','creatures','effects','interface','radio','music']:
    cards=[]
    for a in [i for i in items if i['category']==category]:
        transcript=f'<blockquote>{html.escape(a["transcript"])}</blockquote>' if a['transcript'] else ''
        cards.append(f'<article><h3>{html.escape(a["id"])}</h3><p>{html.escape(a["description"])}</p><p>{a["duration"]} s · stage {a["min_reveal_stage"]} · {"loop" if a["loop"] else "one-shot"}</p>{transcript}<audio controls preload="none" {"loop" if a["loop"] else ""} src="{a["file"]}"></audio><p><a href="{a["file"]}" download>Download WAV</a></p><label>Review <select data-id="{a["id"]}"><option>Unreviewed</option><option>Keep</option><option>Revise</option><option>Skip</option></select></label> <input aria-label="Notes for {a["id"]}" data-note="{a["id"]}" placeholder="Your notes"></article>')
    sections.append('<section><h2>'+category.title()+'</h2>'+''.join(cards)+'</section>')
page='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Stillblue sound review</title><style>body{font:16px system-ui;max-width:900px;margin:40px auto;padding:0 20px;color:#183c43;background:#f4faf9}h1{font-size:36px}h2{margin-top:48px;border-bottom:2px solid #9ac9c3;padding-bottom:10px}article{background:white;border:1px solid #c3d9d7;border-radius:8px;margin:16px 0;padding:18px}audio{width:100%}button,input,select{font:inherit;padding:8px}input{max-width:95%}button{margin:8px 8px 8px 0}blockquote{border-left:3px solid #5eaaa0;margin-left:0;padding-left:15px}p{line-height:1.5}</style><h1>Stillblue · sound review</h1><p>Original synthesized review pack following the three-level AGENTS.md. Start with the short mix, then compare individual sounds. Radio uses a Windows voice as an acting placeholder. Music is optional atmosphere.</p><p>Loop boxes repeat ambience/music. Playback starts only when you press play; selecting another track stops the previous one. Review notes are saved in this browser when available. Export them to keep a portable copy.</p><button id="stop">Stop audio</button><button id="export">Export review notes</button><span id="status" role="status"></span>'''+''.join(sections)+'''<script>
const players=[...document.querySelectorAll('audio')];
players.forEach(p=>p.addEventListener('play',()=>players.forEach(q=>{if(q!==p)q.pause()})));
document.querySelector('#stop').onclick=()=>players.forEach(p=>p.pause());
const fields=[...document.querySelectorAll('[data-id],[data-note]')];
const key='stillblue-audio-review-v1';let notes={};
try{notes=JSON.parse(localStorage.getItem(key)||'{}')}catch(e){}
fields.forEach(f=>{const id=f.dataset.id||f.dataset.note;const k=f.dataset.id?'verdict':'note';f.value=notes[id]?.[k]||f.value;f.addEventListener('change',()=>{(notes[id]??={})[k]=f.value;try{localStorage.setItem(key,JSON.stringify(notes))}catch(e){document.querySelector('#status').textContent='Local saving unavailable; export your notes.'}})});
document.querySelector('#export').onclick=()=>{fields.forEach(f=>{const id=f.dataset.id||f.dataset.note;(notes[id]??={})[f.dataset.id?'verdict':'note']=f.value});const u=URL.createObjectURL(new Blob([JSON.stringify(notes,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='stillblue-audio-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
</script></html>'''
(ROOT/'LISTEN.html').write_text(page,encoding='utf-8')
readme=f'''# Stillblue audio review pack

Open **LISTEN.html** directly in a browser. No server, installation, or network is required for listening. Start with `demo/start_here_shallows_mix.wav`, then review individual clips. The page has Keep/Revise/Skip labels, notes, and JSON export; browser notes do not modify repository files.

## Contents

{len(items)} stereo, 16-bit PCM WAV files at {SR} Hz. Categories: four 24-second ambience loops, five creature calls, movement/combat/repair effects, interface and oxygen alerts, twelve radio previews, two optional music loops, and a mixed demo. See manifest.json for exact durations, reveal stages, transcripts, levels, and sources.

## Direction and provenance

Follows the current three-level AGENTS.md: Shallows, Wreckage Field, The Deep, plus the rocket interior. Quiet, lonely, uncanny. No duplicate-ship dialogue, earlier-crew spoilers in Level 1, launch sequence, or translated creature speech.

Effects, beds, creature sounds, and music are original deterministic procedural synthesis generated by tools/generate_audio.py. No downloaded samples, external recordings, or paid generation services were used. These are review drafts, not recorded ocean realism or a final mastered soundtrack.

Radio is locally rendered Microsoft Zira Desktop speech with band-limiting, soft saturation, light static, and squelch. It is a clearly labeled temporary voice preview, not final OpenAI TTS or actor performance. Raw installed-voice renders are retained in voice-source for reprocessing. Voice engine rights remain with its provider; no blanket third-party asset license is claimed.

## Integration guidance

- Ambient and music WAVs are full-level seamless loops; fade them in/out in the game, and crossfade regions over 1–2 seconds.
- Start ambience around -18 dB relative to the supplied file and adjust by listening. Music is optional and should sit below environment and voice.
- Spatialize creature/impact cues in the engine; source effects are dual-mono stereo for review. Trigger occasional creaks/calls separately so ambience does not repeat obvious events.
- Rotate movement variations. Rate-limit UI and oxygen warnings. Do not stack all alerts.
- Queue radio outside combat, duck ambience/effects during speech, and discard obsolete warnings. Threshold lines must only play at their matching state.
- Use subtitles from voice-lines.json. Respect manifest min_reveal_stage and the actual gameplay event, not just the file name.
- No game code was integrated or changed. Optional music is a review idea, not a newly required game feature.

## Regeneration

From the repository root on Windows, with Python, NumPy, SciPy, and the Microsoft Zira Desktop voice installed:

```powershell
powershell -NoProfile -File audio-review/tools/generate-voice.ps1
python audio-review/tools/generate_audio.py
```

On machines that disable PowerShell script-file execution, the voice script may be blocked. The supplied WAVs are already rendered and need no scripts to play. The current pack was rendered with equivalent direct System.Speech commands, without changing execution policy.

Generation overwrites this pack's generated WAVs, manifest, validation report, listening page, and README. Export review notes first. Voice source creation needs Windows System.Speech; effect generation is otherwise cross-platform. Tested library versions: NumPy 2.3.4 and SciPy 1.18.0.

## Validation

All files were decoded and checked for format, non-silence, and clipping; loop boundaries were checked for discontinuities. Results are in validation.json. This does not replace human listening: no claim of subjective audio approval or final mix quality is made.
'''
(ROOT/'README.md').write_text(readme,encoding='utf-8')
print(f'Generated and validated {len(items)} review clips; {sum((ROOT/i["file"]).stat().st_size for i in items)/1024/1024:.1f} MiB WAV total.')
