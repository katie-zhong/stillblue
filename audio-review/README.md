# Individually paced radio (revision 7)

Open [LISTEN.html](LISTEN.html) for the updated radio, including the cabin preview. [Compare every line with revision 6](archive/v6-radio/LISTEN.html). Warm lines have longer, varied sentence gaps and urgent lines remain brisk. The recorded delivery is the same neural voice; pacing changes do not create a new performance. Listener review is needed for emotion and intelligibility.

Run `python audio-review/tools/radio_emotional_pacing.py` (NumPy, SciPy, ffmpeg) to reproduce this pass. The v6 radio and demos are archived once; source MP3s, creature sounds and other categories remain unchanged. The manifest and radio-pacing.json describe the revision.

## Previous pack notes

# Stillblue audio v6: voice inside the rocket

The [combined A creature cry](experiments/a-combined/03_combined_A.wav) is a separate audition combining the original breathy phrase with refined, shorter calls. It appears in the Creatures section of [LISTEN.html](LISTEN.html), with a link to compare the versions. The current creature files are unchanged.

To use the interactive listening page, clone or download the repository and open `audio-review/LISTEN.html` in a browser; GitHub's file view does not run the HTML page. Individual WAV files can also be downloaded from the repository. Review notes are local to each browser and can be exported from the page.

Open LISTEN.html and start with demo/ship_projector_voice_preview.wav. The preview places the voice over rocket interior hum, with only a short gap between the two lines. All twelve radio lines now use the same in-ship projector/speaker treatment.

Speech is 8% faster without changing pitch. Quiet gaps longer than 280 ms are reduced to approximately 167 ms after tempo adjustment, before the room effect is applied. Leading and trailing source silence is also shortened. Individual word pauses remain intact. Measurements are in radio-pacing.json. The original neural source MP3s are unchanged. Processing: 430–2900 Hz speaker bandwidth, a gentle 1450 Hz enclosure resonance, mild saturation, quiet speech-gated electrical noise, short early reflections, and a dark 0.43-second room tail. No vocoder, fixed-pitch carrier, or pitch-shifted robot effect. The target is a natural person heard through a small hologram terminal in a metal cabin, rather than a close studio microphone.

The stereo clips contain baked room reflections for review; when integrated into a 3D engine, avoid doubling the room reverb or competing spatialization. Subtitles remain in the manifest. The processing is deliberately audible, but intelligibility still needs human review.

Creature clips, ambience, music, interface cues, and effects are byte-identical to v5. The complete previous pack is preserved in archive/v5. Earlier archives remain intact. Current notes use a separate v6 browser key. Voice source MP3s are untouched.

Run `python audio-review/tools/ship_speaker_voice_v6.py` to reproduce this pass (NumPy, SciPy and ffmpeg required). Existing archive/v5 is preserved. Generation replaces radio clips, the cabin preview, the main montage, listening page, README, manifest, and validation report.

57 current clips passed format, non-silence, clipping and loop-boundary checks. This is technical validation, not listening approval. Sources and original voice generation details remain in voice-neural-source/source.json, archive/v3/README.md, and creature-sources/CREDITS.md. No game integration, commit or push performed.
