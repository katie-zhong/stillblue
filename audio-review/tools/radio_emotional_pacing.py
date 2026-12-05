"""Repace the existing neural recordings by line; preserve the v6 radio for comparison."""
from pathlib import Path
import hashlib
import html
import json
import re
import shutil
import subprocess

import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / 'archive' / 'v6-radio'
SR = 32000
RNG = np.random.default_rng(505)

# Silence targets correspond to sentence breaks in the original recordings.
# Tempo changes are pitch-preserving. Urgent lines remain brisk.
PACE = {
    'radio_intro': ([.40, .32], 1.00),
    'radio_return': ([.40, .32], 1.00),
    'radio_retry': ([.35, .38], 1.00),
    'radio_artifact': ([.25, .29], 1.02),
    'radio_deep': ([.34, .30], 1.00),
    'radio_shallows': ([.27], 1.03),
    'radio_wreckage': ([.29], 1.02),
    'radio_oxygen_50': ([.25], 1.03),
    'radio_oxygen_25': ([.18], 1.06),
    'radio_oxygen_10': ([.14], 1.08),
    'radio_base_damage': ([.18], 1.06),
    'radio_say_again': ([], 1.00),
}

def put(dst, src, at, gain=1):
    i = round(at * SR)
    n = min(len(src), len(dst) - i)
    if n > 0:
        dst[i:i+n] += src[:n] * gain

def speaker(x):
    """Same speaker processing as v6, with no pitch shift."""
    x = signal.sosfilt(signal.butter(3, [430, 2900], btype='bandpass', fs=SR, output='sos'), x)
    x /= max(np.max(np.abs(x)), 1e-9)
    b, a = signal.iirpeak(1450, 2.6, fs=SR)
    x += .22 * signal.lfilter(b, a, x)
    x = np.tanh(x * 1.25) / 1.25
    env = np.sqrt(np.maximum(signal.sosfilt(signal.butter(2, 20, fs=SR, output='sos'), x*x), 0))
    hiss = signal.sosfilt(signal.butter(2, [1100, 4800], btype='bandpass', fs=SR, output='sos'), RNG.normal(size=len(x)))
    x += hiss * .012 * np.clip(env * 9, 0, 1)
    clicks = np.zeros(len(x))
    indices = RNG.integers(0, len(x), max(1, int(len(x) / SR * 5)))
    clicks[indices] = RNG.uniform(-.025, .025, len(indices)) * np.clip(env[indices] * 8, 0, 1)
    x += signal.lfilter([1, .4, .15], [1], clicks)
    out = np.zeros((len(x) + int(.55 * SR), 2))
    for c in range(2):
        put(out[:, c], x, .025 + c * .0008, .72)
        for delay, gain in [(.009+c*.001, .20), (.022+c*.003, .17), (.041+c*.005, .13), (.073+c*.007, .09), (.119+c*.009, .055)]:
            put(out[:, c], x, delay, gain)
        t = np.arange(int(.43 * SR)) / SR
        ir = RNG.normal(size=len(t)) * np.exp(-t / .075)
        ir = signal.sosfilt(signal.butter(2, 2200, fs=SR, output='sos'), ir)
        ir /= np.sqrt(np.sum(ir*ir)) + 1e-9
        put(out[:, c], signal.fftconvolve(x, ir) * .14, .047+c*.003)
    return out

def repace(audio, targets, tempo):
    frame = 320
    padded = np.pad(audio, (0, (-len(audio)) % frame))
    energy = np.sqrt(np.mean(padded.reshape(-1, frame)**2, axis=1))
    quiet = energy < 10**(-43/20)
    changes = np.diff(np.r_[False, quiet, False].astype(int))
    runs = [(int(a*frame), min(int(b*frame), len(audio))) for a, b in
            zip(np.flatnonzero(changes == 1), np.flatnonzero(changes == -1))]
    internal = [(a, b) for a, b in runs if a > 0 and b < len(audio) and b-a >= int(.28*SR)]
    if len(internal) != len(targets):
        raise ValueError(f'Expected {len(targets)} sentence gaps, found {len(internal)}')
    start = runs[0][1] - min(runs[0][1], int(.045*SR)) if runs and runs[0][0] == 0 else 0
    end = runs[-1][0] + min(len(audio)-runs[-1][0], int(.08*SR)) if runs and runs[-1][1] == len(audio) else len(audio)
    chunks = []
    cursor = start
    for (a, b), target in zip(internal, targets):
        # Keep the quiet audio at each end of the gap; cross-fade the splice.
        half = min(round(target * tempo * SR / 2), (b-a)//2)
        left = audio[cursor:a+half].copy()
        right = audio[b-half:b].copy()
        n = min(96, len(left), len(right))
        left[-n:] *= np.linspace(1, 0, n)
        right[:n] *= np.linspace(0, 1, n)
        chunks.extend((left, right))
        cursor = b
    chunks.append(audio[cursor:end])
    y = np.concatenate(chunks)
    if tempo != 1:
        data = subprocess.check_output(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0', '-af', f'atempo={tempo}', '-f', 'f32le', 'pipe:1'], input=y.astype('<f4').tobytes())
        y = np.frombuffer(data, dtype='<f4').astype(float)
    return y

def save(path, audio, peak):
    audio = audio.copy()
    audio -= audio.mean(axis=0)
    n = 240
    audio[:n] *= np.linspace(0, 1, n)[:, None]
    audio[-n:] *= np.linspace(1, 0, n)[:, None]
    audio *= peak / (np.max(np.abs(audio)) + 1e-12)
    wavfile.write(path, SR, np.round(audio * 32767).astype(np.int16))
    return audio

def mix(dst, path, at, gain):
    sr, data = wavfile.read(path)
    assert sr == SR and data.ndim == 2 and data.shape[1] == 2
    put(dst, data.astype(float) / 32768, at, gain)

protected = {p: hashlib.sha256(p.read_bytes()).hexdigest() for folder in ['creatures', 'ambience', 'effects', 'interface', 'music', 'voice-neural-source', 'experiments'] for p in (ROOT/folder).rglob('*') if p.is_file()}
ARCHIVE.mkdir(parents=True, exist_ok=True)
for folder in ['radio', 'demo']:
    (ARCHIVE/folder).mkdir(exist_ok=True)
for path in list((ROOT/'radio').glob('*.wav')) + [ROOT/'demo/ship_projector_voice_preview.wav', ROOT/'demo/start_here_shallows_mix.wav']:
    target = ARCHIVE/path.parent.name/path.name
    if not target.exists():
        shutil.copy2(path, target)

items = json.loads((ROOT/'manifest.json').read_text(encoding='utf-8'))
lookup = {a['id']: a for a in items}
measurements = []
for item in (a for a in items if a['category'] == 'radio'):
    name = item['id']
    targets, tempo = PACE[name]
    data = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(ROOT/'voice-neural-source'/(name+'.mp3')), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'])
    source = np.frombuffer(data, dtype='<f4').astype(float)
    output = save(ROOT/item['file'], speaker(repace(source, targets, tempo)), .56)
    item.update(description='Individually paced ship-speaker delivery.', duration=round(len(output)/SR, 3), revision=7,
                peak_dbfs=round(20*np.log10(np.max(np.abs(output))), 2), rms_dbfs=round(20*np.log10(np.sqrt(np.mean(output**2))), 2),
                source='Microsoft Jenny neural recording; individually adjusted sentence gaps and pitch-preserving tempo, with v6 speaker and cabin effects.')
    measurements.append({'id': name, 'target_sentence_gaps_seconds': targets, 'speech_tempo': tempo, 'duration_seconds': item['duration']})

intro = lookup['radio_intro']['duration']
returned = lookup['radio_return']['duration']
second = .6 + intro + .35
end = second + returned + .8
preview = np.zeros((round(end*SR), 2))
mix(preview, ROOT/'ambience/amb_rocket_interior.wav', 0, .6)
mix(preview, ROOT/'interface/radio_open.wav', .3, .22)
mix(preview, ROOT/'radio/radio_intro.wav', .6, 1)
mix(preview, ROOT/'radio/radio_return.wav', second, 1)
mix(preview, ROOT/'interface/radio_close.wav', second+returned+.12, .2)
preview = save(ROOT/'demo/ship_projector_voice_preview.wav', preview, .62)
lookup['ship_projector_voice_preview'].update(description='Individually paced intro and return lines in the rocket cabin.', duration=round(len(preview)/SR, 3), revision=7,
    peak_dbfs=round(20*np.log10(np.max(np.abs(preview))), 2), rms_dbfs=round(20*np.log10(np.sqrt(np.mean(preview**2))), 2), source='Existing rocket ambience and individually paced ship-speaker voice.')

demo = np.zeros((SR*60, 2))
for start in [0, 24, 48]: mix(demo, ROOT/'ambience/amb_shallows.wav', start, .4)
for name, start, gain in [('effects/hull_three_knocks',1,.4), ('radio/radio_intro',4,1), ('effects/swim_stroke_1',13,.5), ('creatures/creature_shallows_chitter',15,.8), ('creatures/creature_shallows_lunge',20,.75), ('effects/attack_hit',24,.6), ('interface/artifact_pickup',26,.65), ('radio/radio_artifact',29,1), ('effects/airlock_cycle',36,.5), ('interface/repair_complete',40,.65), ('radio/radio_return',44,1)]:
    mix(demo, ROOT/(name+'.wav'), start, gain)
demo = save(ROOT/'demo/start_here_shallows_mix.wav', demo, .7)
lookup['start_here_shallows_mix'].update(description='60-second montage with individually paced radio and recorded-source creature cries.', revision=7,
    peak_dbfs=round(20*np.log10(np.max(np.abs(demo))), 2), rms_dbfs=round(20*np.log10(np.sqrt(np.mean(demo**2))), 2), source='Existing effects, creature cries and individually paced ship-speaker voice.')

page = (ROOT/'LISTEN.html').read_text(encoding='utf-8')
start, end = page.index('<h1>'), page.index('<button id="stop">')
page = page[:start] + '<h1>Stillblue · audio review</h1><p>Radio lines now have individual pacing: warmer lines have room to breathe and urgent alerts stay brisk. <a href="archive/v6-radio/LISTEN.html">Compare the previous radio delivery</a>.</p><p>Choose a clip to play. Notes are saved in this browser when available; export to preserve them.</p>' + page[end:]
for item in [a for a in items if a['category'] == 'radio' or a['id'] in ('ship_projector_voice_preview', 'start_here_shallows_mix')]:
    name = item['id']
    pattern = r'<article><h3>' + re.escape(name) + r'</h3>.*?</article>'
    match = re.search(pattern, page, re.DOTALL)
    if not match:
        raise ValueError(f'Missing card: {name}')
    card = match.group()
    card = re.sub(r'(<h3>.*?</h3><p>).*?(</p><p>)', lambda m: m.group(1)+html.escape(item['description'])+m.group(2), card, count=1)
    card = re.sub(r'<p>[\d.]+ s / stage (\d+)</p>', lambda m: f'<p>{item["duration"]} s / stage {m.group(1)}</p>', card, count=1)
    card = card.replace('?v=6', '?v=7')
    page = page[:match.start()] + card + page[match.end():]
(ROOT/'LISTEN.html').write_text(page, encoding='utf-8')

cards = []
for item in (a for a in items if a['category'] == 'radio'):
    name = item['id']
    cards.append(f'<section><h2>{html.escape(name)}</h2><p>{html.escape(item["transcript"])}</p><p>Previous</p><audio controls preload="none" src="radio/{name}.wav"></audio><p>New</p><audio controls preload="none" src="../../radio/{name}.wav"></audio></section>')
(ARCHIVE/'LISTEN.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Radio comparison</title><style>body{font:16px system-ui;max-width:800px;margin:40px auto;padding:0 20px;background:#101d22;color:#dfefec}section{border-top:1px solid #45606a;padding:12px 0}audio{width:100%}a{color:#8bdccc}</style><h1>Radio pacing comparison</h1><p>Previous and new versions of every line. The new pass varies pauses and speed by context.</p><p><a href="../../LISTEN.html">Back to the sound pack</a></p>' + ''.join(cards) + '<script>const p=[...document.querySelectorAll("audio")];p.forEach(x=>x.addEventListener("play",()=>p.forEach(y=>{if(x!==y)y.pause()})));</script></html>', encoding='utf-8')
(ARCHIVE/'README.md').write_text('# Previous radio pacing\n\nThese are the unmodified v6 radio clips and two demos, kept for comparison with the individually paced revision. Open LISTEN.html to compare each line.\n', encoding='utf-8')
(ROOT/'radio-pacing.json').write_text(json.dumps(measurements, indent=2), encoding='utf-8')
(ROOT/'manifest.json').write_text(json.dumps(items, indent=2), encoding='utf-8')
readme = ROOT/'README.md'
old = readme.read_text(encoding='utf-8')
note = '''# Individually paced radio (revision 7)

Open [LISTEN.html](LISTEN.html) for the updated radio, including the cabin preview. [Compare every line with revision 6](archive/v6-radio/LISTEN.html). Warm lines have longer, varied sentence gaps and urgent lines remain brisk. The recorded delivery is the same neural voice; pacing changes do not create a new performance. Listener review is needed for emotion and intelligibility.

Run `python audio-review/tools/radio_emotional_pacing.py` (NumPy, SciPy, ffmpeg) to reproduce this pass. The v6 radio and demos are archived once; source MP3s, creature sounds and other categories remain unchanged. The manifest and radio-pacing.json describe the revision.

## Previous pack notes

'''
if '# Individually paced radio (revision 7)' not in old:
    readme.write_text(note + old, encoding='utf-8')

checks = []
for item in items:
    sr, data = wavfile.read(ROOT/item['file'])
    audio = data.astype(float) / 32768
    assert sr == SR and data.ndim == 2 and data.shape[1] == 2 and np.max(np.abs(audio)) < .99 and np.sqrt(np.mean(audio**2)) > 1e-5
    seam = float(np.max(np.abs(audio[0]-audio[-1])))
    if item['loop']: assert seam < .03
    checks.append(dict(id=item['id'], passed=True, frames=len(data), peak_dbfs=round(20*np.log10(np.max(np.abs(audio))), 2), loop_boundary_jump=round(seam, 6)))
for path, digest in protected.items():
    assert hashlib.sha256(path.read_bytes()).hexdigest() == digest, path
(ROOT/'validation.json').write_text(json.dumps(checks, indent=2), encoding='utf-8')
print(f'Updated {len(measurements)} radio clips; validated {len(checks)} audio files and protected source hashes.')
