# Stillblue audio review: natural assistant voice (v3)

Open LISTEN.html. Radio is now natural, calm, conversational speech, with no vocoder, metallic modulation, pitch shifting, added static, or impersonation of a named assistant. The twelve source lines and reveal stages are unchanged.

Voice source: Microsoft en-US-JennyNeural, generated through edge-tts 7.4.2 at -3% rate and native pitch. Original MP3s and provider metadata are in voice-neural-source. The game dialogue was sent to the online speech service during generation; playback of the saved files is offline. Processing is format conversion, short edge fades, and peak adjustment only. This remains synthesized speech, not human voice acting.

The eight longer creature sounds from v2 remain unchanged, as do ambience, effects, interface cues, and optional music. The 60-second montage now uses the natural voice. All 55 active clips passed format, non-silence, clipping, and loop-boundary checks. Listening quality and voice preference still need user review.

Original listening pages and sounds remain in archive/v1 and archive/v2. V3 review notes use a separate browser key; older notes remain available on their archived page. No game integration, commit, or push was performed.

## Regeneration

Use tools/generate_neural_voice.py in the isolated environment at %LOCALAPPDATA%/stillblue-audio-env (edge-tts installed). It reuses existing source MP3s; to change a line or voice, first move its old source file aside. The script uses Windows certificate trust through pip's bundled truststore and keeps TLS verification enabled.

Then run `python audio-review/tools/apply_neural_voice_v3.py` using Python with NumPy and SciPy, and ffmpeg on PATH. The v2 archive is created once and preserved. Regeneration overwrites current radio WAVs, montage, listening page, README, manifest, and validation report. Export review notes first.

Provider documentation: https://github.com/rany2/edge-tts . These are review assets; no blanket provider license or commercial redistribution rights are asserted. Other audio provenance and original production notes are retained in archive/v2/README.md.
