# Stillblue audio v5: voice inside the rocket

Open LISTEN.html and start with demo/ship_projector_voice_preview.wav. The 24-second preview places the voice over rocket interior hum. All twelve radio lines now use the same in-ship projector/speaker treatment.

The clean neural delivery and original pitch are retained. Processing: 430–2900 Hz speaker bandwidth, a gentle 1450 Hz enclosure resonance, mild saturation, quiet speech-gated electrical noise, short early reflections, and a dark 0.43-second room tail. No vocoder, fixed-pitch carrier, or pitch-shifted robot effect. The target is a natural person heard through a small hologram terminal in a metal cabin, rather than a close studio microphone.

The stereo clips contain baked room reflections for review; when integrated into a 3D engine, avoid doubling the room reverb or competing spatialization. Subtitles remain in the manifest. The processing is deliberately audible, but intelligibility still needs human review.

Creature clips, ambience, music, interface cues, and effects are byte-identical to v4. The complete previous pack is preserved in archive/v4. Earlier archives remain intact. Current notes use a separate v5 browser key. Voice source MP3s are untouched.

Run `python audio-review/tools/ship_speaker_voice_v5.py` to reproduce this pass (NumPy, SciPy and ffmpeg required). Existing archive/v4 is preserved. Generation replaces radio clips, the cabin preview, the main montage, listening page, README, manifest, and validation report.

57 current clips passed format, non-silence, clipping and loop-boundary checks. This is technical validation, not listening approval. Sources and original voice generation details remain in voice-neural-source/source.json, archive/v3/README.md, and creature-sources/CREDITS.md. No game integration, commit or push performed.
