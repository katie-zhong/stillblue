"""Create a separate audition combining the original and refined A cries."""
from pathlib import Path
import hashlib
import json

import numpy as np
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'experiments' / 'a-combined'
SR = 32000
protected = {p: hashlib.sha256(p.read_bytes()).hexdigest() for p in ROOT.rglob('*.wav') if OUT not in p.parents}
OUT.mkdir(parents=True, exist_ok=True)

def load(path):
    sr, audio = wavfile.read(path)
    if sr != SR or audio.ndim != 2 or audio.shape[1] != 2:
        raise ValueError(f'Unexpected audio format: {path}')
    return audio.astype(np.float64) / 32768

original = load(ROOT / 'experiments/a-refined/01_original_A.wav')
refined = load(ROOT / 'experiments/a-refined/02_refined_A.wav')

# Let the original breathe, then answer with the refined irregular calls.
# The short overlap has smooth fades so neither source is abruptly cut.
phrase = original[:int(2.55 * SR)].copy()
calls = refined[int(.77 * SR):].copy()
fade = int(.24 * SR)
phrase[-fade:] *= np.linspace(1, 0, fade)[:, None]
calls[:fade] *= np.linspace(0, 1, fade)[:, None]
offset = int(2.38 * SR)
combined = np.zeros((offset + len(calls), 2))
combined[:len(phrase)] += phrase
combined[offset:] += calls

versions = [('01_original_A', 'Original A', original),
            ('02_refined_A', 'Refined A', refined),
            ('03_combined_A', 'Combined A', combined)]
normalized = []
for _, _, source in versions:
    audio = source.copy()
    audio -= audio.mean(axis=0)
    edge = 200
    audio[:edge] *= np.linspace(0, 1, edge)[:, None]
    audio[-edge:] *= np.linspace(1, 0, edge)[:, None]
    audio *= 10 ** (-23 / 20) / np.sqrt(np.mean(audio ** 2))
    normalized.append(audio)
gain = min(1, .55 / max(np.max(np.abs(audio)) for audio in normalized))
metadata, montage = [], []
for (name, title, _), audio in zip(versions, normalized):
    audio *= gain
    filename = name + '.wav'
    wavfile.write(OUT / filename, SR, np.round(audio * 32767).astype(np.int16))
    metadata.append({'title': title, 'file': filename, 'duration_seconds': round(len(audio) / SR, 3),
                     'peak_dbfs': round(20 * np.log10(np.max(np.abs(audio))), 2),
                     'rms_dbfs': round(20 * np.log10(np.sqrt(np.mean(audio ** 2))), 2)})
    montage.extend([audio, np.zeros((int(1.15 * SR), 2))])
wavfile.write(OUT / 'START_HERE.wav', SR, np.round(np.concatenate(montage[:-1]) * 32767).astype(np.int16))

for path in OUT.glob('*.wav'):
    sr, audio = wavfile.read(path)
    assert sr == SR and audio.ndim == 2 and audio.shape[1] == 2
    assert np.std(audio) > 1 and np.max(np.abs(audio.astype(float))) < 32767
for path, digest in protected.items():
    assert hashlib.sha256(path.read_bytes()).hexdigest() == digest, path

(OUT / 'manifest.json').write_text(json.dumps({'variants': metadata,
    'construction': 'Original A 0–2.55 seconds, then refined A from 0.77 seconds, with a short faded overlap.',
    'sources': ['../a-refined/01_original_A.wav', '../a-refined/02_refined_A.wav']}, indent=2), encoding='utf-8')
cards = ''.join(f'<section><h2>{item["title"]}</h2><p>{item["duration_seconds"]} seconds</p><audio controls preload="none" src="{item["file"]}"></audio><p><a download href="{item["file"]}">Download WAV</a></p></section>' for item in metadata)
(OUT / 'LISTEN.html').write_text('''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Stillblue — combined A</title><style>body{max-width:800px;margin:40px auto;padding:0 20px;font:17px system-ui;background:#101d22;color:#dfefec}p{line-height:1.5}section{border-top:1px solid #45606a;padding:15px 0;margin-top:24px}audio{width:100%}a{color:#8bdccc}button{font:inherit;padding:8px 16px}</style><h1>Combining A and refined A</h1><p>A longer breathy phrase from original A leads into the shorter, irregular calls from refined A. This is a separate audition.</p><p>Comparison: original A → refined A → combined A. Average levels are matched; perceived loudness can still vary.</p><audio controls preload="none" src="START_HERE.wav"></audio><p><button id="stop">Stop audio</button></p>''' + cards + '''<p><a href="../a-refined/LISTEN.html">Previous audition</a> · <a href="../../LISTEN.html">Current sound pack</a></p><script>const p=[...document.querySelectorAll('audio')];p.forEach(x=>x.addEventListener('play',()=>p.forEach(y=>{if(x!==y)y.pause()})));document.querySelector('#stop').onclick=()=>p.forEach(x=>x.pause());</script></html>''', encoding='utf-8')
(OUT / 'README.md').write_text('''# Combined A audition

Open LISTEN.html or START_HERE.wav. The comparison plays original A, refined A, then the combined version. The combination starts with a longer phrase from A and moves into refined A's shorter calls, with a short faded overlap. Average levels are matched; perceived loudness may differ.

This is a separate audition; the active pack and previous experiments are unchanged. WAV format, non-silence, peak limits and existing WAV hashes were checked. Human listening review is still needed.

Source and license details: [previous experiment](../a-refined/README.md), [creature source credits](../../creature-sources/CREDITS.md). Regenerate with `python audio-review/tools/combine_creature_a.py` (NumPy and SciPy); only this experiment's files are replaced.
''', encoding='utf-8')
print('Combined audition generated; WAV checks and existing audio hashes passed.')
